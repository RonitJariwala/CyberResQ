import json

from app.config import ROOT

ACCOUNTS = [
    {"name": "Gmail", "type": "email", "signed_in_on_device": True},
    {"name": "Bank", "type": "bank", "two_factor": True, "resets_through": "Gmail"},
]


def begin(client, path="/api/incidents", **body):
    i = client.post(path, json=body).json()
    base = f"/api/incidents/{i['id']}"
    assert client.post(base + "/contain").status_code == 200
    return base, client.post(base + "/investigate").json()


def finish(client, base, incident):
    for step in incident["plan"]:
        incident = client.post(f"{base}/steps/{step['id']}/done").json()
    return incident


def practice(client, name):
    return begin(client, "/api/incidents/practice", scenario=name)


def test_infostealer_runs_to_the_end_and_is_saved(client):
    base, i = practice(client, "infostealer")
    assert i["severity"]["route"] == "guided"
    assert finish(client, base, i)["stage"] == "verify"
    client.post(base + "/verify", json={"outcome": "clean"})
    assert client.get(base).json()["stage"] == "closed"


def test_ransomware_goes_to_a_human(client):
    _, i = practice(client, "ransomware")
    assert i["severity"]["route"] == "escalate"
    assert "expert" in i["plan"][0]["title"]


def test_returning_threat_loops_back_then_escalates(client):
    base, i = practice(client, "infostealer")
    finish(client, base, i)
    assert client.post(base + "/verify", json={"outcome": "threat_remains"}).json()["stage"] == "contain"
    client.post(base + "/contain")
    i = client.post(base + "/investigate").json()
    assert i["severity"]["route"] == "escalate"
    assert len({e["id"] for e in i["evidence"]}) == len(i["evidence"])


def test_steps_cannot_be_skipped(client):
    i = client.post("/api/incidents/practice", json={"scenario": "infostealer"}).json()
    base = f"/api/incidents/{i['id']}"
    assert client.post(base + "/investigate").status_code == 409
    assert client.post(base + "/verify", json={"outcome": "clean"}).status_code == 409
    assert client.get(base + "/report").status_code == 409


def test_own_details_with_evidence_file(client):
    evidence = json.loads((ROOT / "examples" / "evidence_example.json").read_text())
    base, i = begin(client, accounts=ACCOUNTS, evidence=evidence)
    assert i["claims"][0]["confidence"] == "confirmed"  # matched despite different capitals
    assert i["plan"][0]["title"] == "Secure Gmail"
    finish(client, base, i)
    assert client.post(base + "/verify", json={"evidence": evidence}).json()["stage"] == "contain"


def test_hacked_email_without_a_scan(client):
    accounts = [{**ACCOUNTS[0], "strange_activity": True}, ACCOUNTS[1]]
    base, i = begin(client, accounts=accounts, hacked_account="Gmail")
    assert i["severity"]["route"] == "guided"
    assert i["claims"][0]["confidence"] == "possible"  # only the user's word
    assert "Gmail" in i["claims"][0]["text"]
    assert not any("Reset" in s["title"] for s in i["plan"])
    finish(client, base, i)
    assert "No scan" in client.post(base + "/verify", json={"outcome": "clean"}).json()["verification"]


def test_no_clues_goes_to_a_human(client):
    _, i = begin(client, accounts=ACCOUNTS)
    assert i["severity"]["route"] == "escalate"


def test_bad_input_is_refused(client):
    event = {"id": "E1", "time": "2026-01-01T00:00:00", "source": "s", "type": "t", "actor": "a", "detail": "d"}
    for body in [
        {"accounts": []},
        {"accounts": [ACCOUNTS[0], ACCOUNTS[0]]},
        {"accounts": [ACCOUNTS[1]]},
        {"accounts": [{**ACCOUNTS[0], "password": "secret"}]},
        {"accounts": ACCOUNTS, "evidence": [event, event]},
        {"accounts": ACCOUNTS, "evidence": [{**event, "source": "user_report"}]},
        {"accounts": ACCOUNTS, "evidence": [{**event, "time": "yesterday"}]},
    ]:
        assert client.post("/api/incidents", json=body).status_code == 422, body


def test_report_is_escaped_and_delete_works(client):
    base, _ = begin(client, accounts=ACCOUNTS, description="<script>alert(1)</script>",
                    ran_suspicious_program=True)
    page = client.get(base + "/report").text
    assert "<script>" not in page and "&lt;script&gt;" in page
    assert client.delete(base).status_code == 200
    assert client.get(base).status_code == 404
    assert client.get("/api/incidents").json() == []


def test_other_host_names_are_refused(client):
    assert client.get("/api/incidents", headers={"host": "evil.example"}).status_code == 400


def test_steps_can_be_undone_even_after_the_last_one(client):
    base, i = practice(client, "infostealer")
    assert client.post(base + "/steps/S1/undo").json()["stage"] == "recover"
    assert finish(client, base, i)["stage"] == "verify"
    i = client.post(base + "/steps/S2/undo").json()
    assert i["stage"] == "recover"
    assert [s["id"] for s in i["plan"] if not s["done"]] == ["S2"]
    assert client.post(base + "/steps/S99/undo").status_code == 404
    client.post(base + "/steps/S2/done")
    client.post(base + "/verify", json={"outcome": "clean"})
    assert client.post(base + "/steps/S1/undo").status_code == 409


def test_map_says_how_each_account_is_reached(client):
    _, i = practice(client, "infostealer")
    assert {a["id"]: a["via"] for a in i["map"]["accounts"]} == {
        "gmail": "laptop", "instagram": "laptop", "bank": "gmail", "shopping": "gmail"}
