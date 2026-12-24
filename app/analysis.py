"""Flowchart step 4: turn evidence into claims and a timeline.

Rules decide WHAT happened and HOW SURE we are. The explainer (an LLM, if you
turn it on) may only reword a claim. check_claims() refuses anything else.
"""
import re

# needs:  evidence types that create the claim
# any:    evidence types that can also support it
# strong: types that are good evidence on their own
RULES = [
    {"id": "malware_ran", "attack": "T1204.002", "needs": {"untrusted_process"},
     "any": {"file_download", "untrusted_process"}, "strong": {"untrusted_process"},
     "text": "An untrusted program ran on this device."},
    {"id": "persistence", "attack": "T1547.001", "needs": {"new_startup_item"},
     "any": {"new_startup_item"}, "strong": {"new_startup_item"},
     "text": "A program set itself to run every time the device starts."},
    {"id": "passwords_exposed", "attack": "T1555.003", "needs": {"browser_store_read"},
     "any": {"browser_store_read", "unknown_upload"}, "strong": {"browser_store_read"},
     "text": "A program read the sign-in details saved in the browser."},
    {"id": "account_misused", "attack": "T1078", "needs": {"unfamiliar_login"},
     "any": {"unfamiliar_login"}, "strong": set(),
     "text": "Someone else may have signed in to {actor}."},
    {"id": "files_encrypted", "attack": "T1486", "needs": {"mass_file_change"},
     "any": {"mass_file_change", "ransom_note"}, "strong": {"mass_file_change"},
     "text": "Files on this device appear to be locked by ransomware."},
]

# Things an explainer must not introduce: links, IP addresses, file names, code.
SPECIFICS = re.compile(r"https?://\S+|www\.\S+|\b\d{1,3}(?:\.\d{1,3}){3}\b"
                       r"|\b[\w-]+\.(?:exe|dll|bat|cmd|ps1|vbs|js|msi|scr)\b|`[^`]*`", re.I)


def confidence(items, strong_types):
    """Confirmed: two independent sources. Likely: one strong source. Else possible.

    What the user tells us never counts as strong, because they may be mistaken.
    """
    if len({e["source"] for e in items}) >= 2:
        return "confirmed"
    if any(e["type"] in strong_types and e["source"] != "user_report" for e in items):
        return "likely"
    return "possible"


def find_claims(evidence, labels=None):
    labels, claims = labels or {}, []
    for rule in RULES:
        # Windows ignores capitals in file names, so compare without them.
        actors = {e["actor"].casefold(): e["actor"] for e in evidence if e["type"] in rule["needs"]}
        for key, actor in sorted(actors.items()):
            items = [e for e in evidence
                     if e["type"] in rule["any"] and e["actor"].casefold() == key]
            claims.append({
                "id": f"{rule['id']}:{actor}", "rule": rule["id"], "actor": actor,
                "attack": rule["attack"], "evidence": [e["id"] for e in items],
                "text": rule["text"].format(actor=labels.get(actor, actor)),
                "confidence": confidence(items, rule["strong"]),
            })
    return claims


def check_claims(drafts, rule_claims, evidence):
    """Safety check on the explainer's wording. Returns (accepted, rejected)."""
    details = {e["id"]: e["detail"] for e in evidence}
    known = {c["id"]: c for c in rule_claims}
    accepted, rejected = [], []
    for d in drafts if isinstance(drafts, list) else []:
        if not isinstance(d, dict) or not isinstance(d.get("evidence"), list):
            rejected.append({"id": "unreadable", "reason": "No evidence list"})
            continue
        original, cited = known.get(str(d.get("id"))), {str(x) for x in d["evidence"]}
        text = str(d.get("text") or "").strip()
        reason = None
        if original is None:
            reason = "No rule produced this claim"
        elif not cited:
            reason = "No evidence cited"
        elif not cited <= set(details):
            reason = "Cites evidence that does not exist"
        elif not cited <= set(original["evidence"]):
            reason = "Cites evidence unrelated to this claim"
        elif not text or len(text) > 300:
            reason = "Wording is empty or too long"
        else:
            allowed = (original["text"] + " " + " ".join(details[i] for i in cited)).casefold()
            if any(s.casefold() not in allowed for s in SPECIFICS.findall(text)):
                reason = "Adds a link, address, file or command that isn't in the evidence"
        if reason:
            rejected.append({"id": str(d.get("id")), "text": text, "reason": reason})
        else:
            accepted.append({**original, "text": text})  # only the wording changes
    return accepted, rejected


def analyse(evidence, explainer=None, labels=None):
    rule_claims = find_claims(evidence, labels)
    accepted, rejected, writer = [], [], "rules"
    if explainer and rule_claims:
        try:
            accepted, rejected = check_claims(explainer(rule_claims, evidence), rule_claims, evidence)
            writer = "ai" if accepted else "rules"
        except Exception as error:  # a broken AI must never block recovery
            rejected = [{"id": "all", "reason": f"AI unavailable ({type(error).__name__})"}]
    # A finding never disappears: if the AI skipped or broke one, use the rule's wording.
    reworded = {c["id"]: c for c in accepted}
    return {
        "timeline": sorted(evidence, key=lambda e: e["time"]),
        "claims": [reworded.get(c["id"], c) for c in rule_claims],
        "rejected_claims": rejected, "written_by": writer,
    }
