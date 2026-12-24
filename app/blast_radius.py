"""Blast radius map: which accounts could the attacker reach next?

Weights live in config.json. They rank accounts; they are not probabilities.
"""
import networkx as nx

from .config import CONFIG

WHY = {
    "saved_password": "its password was saved on {source}",
    "active_session": "it was signed in on {source}, and a stolen sign-in can skip two-factor login",
    "reused_password": "it shares a password with {source}",
    "email_reset": "its password can be reset through {source}",
}


def device_basis(claims):
    """How good is the proof that the device leaked sign-in details?"""
    for basis, rules in (("proven", {"passwords_exposed"}), ("suspected", {"malware_ran", "persistence"})):
        proof = sorted({e for c in claims if c["rule"] in rules for e in c["evidence"]})
        if proof:
            return basis, proof
    return "possible", []


def build_map(case, claims):
    device, accounts = case["device"], {a["id"]: a for a in case["accounts"]}
    labels = {device["id"]: device["label"], **{k: a["label"] for k, a in accounts.items()}}
    origin = case.get("origin", device["id"])
    basis, proof = device_basis(claims)
    misused = {c["actor"]: c["evidence"] for c in claims
               if c["rule"] == "account_misused" and c["actor"] in accounts}

    graph = nx.DiGraph()
    graph.add_nodes_from(labels)
    for link in case["links"]:
        a, b, kind = link["from"], link["to"], link["kind"]
        strength, edge_basis, evidence = CONFIG["link_strength"][kind], "possible", []
        if a == device["id"]:  # device evidence drives the map here
            strength *= CONFIG["device_basis"][basis]
            edge_basis, evidence = basis, proof
        if accounts[b]["two_factor"] and kind != "active_session":
            strength *= CONFIG["two_factor_multiplier"]
        # Two links between the same places: keep the stronger one.
        if not graph.has_edge(a, b) or strength > graph[a][b]["strength"]:
            graph.add_edge(a, b, strength=strength, kind=kind, basis=edge_basis, evidence=evidence)

    # Start from the hacked item and from accounts already showing strange activity,
    # then follow the strongest path to everything else.
    reach = {m: CONFIG["strange_activity_reach"] for m in misused}
    reach[origin] = 1.0
    parent, queue, finished = {}, set(reach), set()
    while queue:
        node = max(sorted(queue), key=reach.get)
        queue.remove(node)
        finished.add(node)
        for nxt in graph.successors(node):
            score = reach[node] * graph[node][nxt]["strength"]
            if nxt not in finished and score > reach.get(nxt, 0):
                reach[nxt], parent[nxt] = score, node
                queue.add(nxt)

    def hops(node):
        count = 0
        while node in parent:
            node, count = parent[node], count + 1
        return count if node == origin else count + 1

    found = []
    for acc_id, score in reach.items():
        if acc_id not in accounts:
            continue
        acc, reasons, evidence = accounts[acc_id], [], []
        if acc_id == origin:
            reasons.append("it is the account that was hacked")
        elif acc_id in parent:
            edge = graph[parent[acc_id]][acc_id]
            reasons.append(WHY[edge["kind"]].format(source=labels[parent[acc_id]]))
            evidence += edge["evidence"]
        if acc_id in misused:
            reasons.append("it shows activity you don't recognise")
            evidence += misused[acc_id]
        # An account that opens other accounts is worth more than its own impact.
        unlocks = sum(accounts[n]["impact"] * graph[acc_id][n]["strength"]
                      for n in graph.successors(acc_id) if n in accounts)
        found.append({
            "id": acc_id, "label": acc["label"], "type": acc.get("type", "other"),
            "two_factor": acc["two_factor"], "hops": hops(acc_id), "via": parent.get(acc_id), "reach": round(score, 2),
            "risk": "high" if score >= 0.6 else "medium" if score >= 0.3 else "low",
            "priority": round(score * (acc["impact"] + unlocks), 1),
            "reason": ", and ".join(reasons), "evidence": sorted(set(evidence)),
        })
    found.sort(key=lambda n: (n["id"] != origin, -n["priority"], n["label"]))
    shown = {n["id"] for n in found} | {origin}
    return {
        "start": {"id": origin, "label": labels[origin],
                  "kind": "device" if origin == device["id"] else "account"},
        "accounts": found,
        "links": [{"from": a, "to": b, "kind": d["kind"], "basis": d["basis"], "evidence": d["evidence"]}
                  for a, b, d in graph.edges(data=True) if a in shown and b in shown],
        "not_reached": sorted(a["label"] for k, a in accounts.items() if k not in shown),
    }
