from app.analysis import analyse
from app.blast_radius import build_map

DEVICE = {"id": "device", "label": "Laptop"}


def acc(i, impact=5, two_factor=False):
    return {"id": i, "label": i, "impact": impact, "two_factor": two_factor}


def case(accounts, links, origin="device"):
    return {"device": DEVICE, "origin": origin, "accounts": accounts,
            "links": [{"from": a, "to": b, "kind": k} for a, b, k in links]}


def claim(rule, actor="x.exe"):
    return {"rule": rule, "actor": actor, "evidence": ["E1"]}


def reach(c, claims=()):
    return {a["id"]: a["reach"] for a in build_map(c, list(claims))["accounts"]}


def test_better_device_evidence_means_higher_reach():
    c = case([acc("mail")], [("device", "mail", "saved_password")])
    assert (reach(c)["mail"] < reach(c, [claim("malware_ran")])["mail"]
            < reach(c, [claim("passwords_exposed")])["mail"])


def test_two_factor_helps_except_against_stolen_sessions():
    links = lambda kind: [("device", "plain", kind), ("device", "guarded", kind)]
    accounts = [acc("plain"), acc("guarded", two_factor=True)]
    r = reach(case(accounts, links("saved_password")))
    assert r["guarded"] < r["plain"]
    r = reach(case(accounts, links("active_session")))
    assert r["guarded"] == r["plain"]


def test_hacked_email_is_first_and_spreads():
    c = case([acc("shop"), acc("mail", 9)], [("mail", "shop", "email_reset")], origin="mail")
    m = build_map(c, [])
    assert [a["id"] for a in m["accounts"]] == ["mail", "shop"]
    assert m["start"]["kind"] == "account"


def test_loops_finish_and_unconnected_accounts_are_listed():
    c = case([acc("a"), acc("b"), acc("alone")],
             [("device", "a", "saved_password"), ("a", "b", "reused_password"), ("b", "a", "reused_password")])
    m = build_map(c, [])
    assert {a["id"]: a["hops"] for a in m["accounts"]} == {"a": 1, "b": 2}
    assert m["not_reached"] == ["alone"]


def test_strange_activity_spreads_too():
    c = case([acc("mail"), acc("shop")], [("mail", "shop", "email_reset")])
    assert set(reach(c, [claim("account_misused", "mail")])) == {"mail", "shop"}


def test_removing_one_log_changes_the_sample_map():
    from app.workflow import SCENARIOS
    s = SCENARIOS["infostealer"]
    less = [e for e in s["evidence"] if e["type"] != "browser_store_read"]
    assert reach(s, analyse(s["evidence"])["claims"])["gmail"] > reach(s, analyse(less)["claims"])["gmail"]
