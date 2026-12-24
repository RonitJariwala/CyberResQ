import json

import pytest

from app.analysis import analyse, check_claims, find_claims
from app.explainer import llm_explainer
from app.workflow import SCENARIOS

EVIDENCE = SCENARIOS["infostealer"]["evidence"]


def test_confidence_comes_from_rules():
    found = {c["rule"]: c["confidence"] for c in analyse(EVIDENCE)["claims"]}
    assert found == {"malware_ran": "confirmed", "persistence": "likely",
                     "passwords_exposed": "confirmed", "account_misused": "possible"}


@pytest.mark.parametrize("change", [
    {"evidence": []}, {"evidence": ["E99"]}, {"evidence": ["E06"]}, {"evidence": None},
    {"id": "invented"}, {"text": ""}, {"text": "x" * 301},
    {"text": "Visit https://evil.example to fix this."}, {"text": "Delete other.exe now."},
    {"text": "It contacted 198.51.100.7."}, {"text": "Run `format c:`"},
])
def test_bad_ai_wording_is_rejected(change):
    rules = find_claims(EVIDENCE)
    accepted, rejected = check_claims([{**rules[0], **change}], rules, EVIDENCE)
    assert not accepted and len(rejected) == 1


def test_ai_changes_wording_but_not_confidence():
    ai = lambda claims, _: [{**c, "text": "Plain words.", "confidence": "confirmed"} for c in claims]
    result = analyse(EVIDENCE, ai)
    assert result["written_by"] == "ai"
    assert {c["text"] for c in result["claims"]} == {"Plain words."}
    assert [c["confidence"] for c in result["claims"]] == [c["confidence"] for c in find_claims(EVIDENCE)]


@pytest.mark.parametrize("ai", [lambda c, e: [], lambda c, e: "nonsense", lambda c, e: 1 / 0])
def test_findings_survive_a_broken_ai(ai):
    assert analyse(EVIDENCE, ai)["claims"] == find_claims(EVIDENCE)


def test_llm_reply_is_read_and_emails_are_hidden():
    evidence = [{**EVIDENCE[1], "detail": "Ran for sam@example.com"}]
    claims = find_claims(evidence)
    sent = []

    def fake(prompt):
        sent.append(prompt)
        return "```json\n" + json.dumps([{**claims[0], "text": "A program ran."}]) + "\n```"

    assert llm_explainer(claims, evidence, fake)[0]["text"] == "A program ran."
    assert "sam@example.com" not in sent[0]


def test_confirmed_malware_is_never_low_severity():
    from app.recovery import score_severity
    result = score_severity([{"rule": "malware_ran", "confidence": "confirmed"}])
    assert result["level"] == "medium" and result["route"] == "guided"
