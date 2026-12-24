"""The flowchart as code. Each function is one arrow; steps can't be skipped."""
import json
import uuid
from datetime import datetime, timezone

from .analysis import analyse, find_claims
from .blast_radius import build_map
from .config import ROOT
from .explainer import get_explainer
from .recovery import CONTAINMENT, HARDENING, build_plan, score_severity

SCENARIOS = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in (ROOT / "data").glob("*.json")}


class WrongStage(Exception):
    pass


def need(incident, stage):
    if incident["stage"] != stage:
        raise WrongStage(f"This needs stage {stage}, but the incident is at {incident['stage']}.")


def report(case, practice):
    return {"id": uuid.uuid4().hex, "created": datetime.now(timezone.utc).isoformat(),
            "practice": practice, "case": case, "stage": "contain", "round": 1,
            "title": case["title"], "user_report": case["user_report"],
            "containment": CONTAINMENT, "evidence": list(case["evidence"])}


def contain(incident):
    need(incident, "contain")
    incident["stage"] = "investigate"


def investigate(incident):
    need(incident, "investigate")
    case = incident["case"]
    labels = {a["id"]: a["label"] for a in case["accounts"]}
    incident.update(analyse(incident["evidence"], get_explainer(), labels))
    incident["map"] = build_map(case, incident["claims"])
    incident["severity"] = score_severity(incident["claims"], threat_returned=incident["round"] > 1)
    incident["plan"] = build_plan(incident["severity"]["route"], incident["claims"], incident["map"])
    incident["stage"] = "recover"


def finish_step(incident, step_id):
    need(incident, "recover")
    step = next((s for s in incident["plan"] if s["id"] == step_id), None)
    if step is None:
        raise KeyError(step_id)
    step["done"] = True
    if all(s["done"] for s in incident["plan"]):
        incident["stage"] = "verify"


def undo_step(incident, step_id):
    """Reopen a step marked done by mistake, even if it was the last one."""
    if incident["stage"] != "verify":
        need(incident, "recover")
    step = next((s for s in incident["plan"] if s["id"] == step_id), None)
    if step is None:
        raise KeyError(step_id)
    step["done"] = False
    incident["stage"] = "recover"


def verify(incident, outcome=None, evidence=None):
    """Check again using new evidence, or the outcome the person picked."""
    need(incident, "verify")
    found = evidence if evidence is not None else []
    if incident["practice"] and outcome:
        found = incident["case"]["rescan"][outcome]
    threat = outcome == "threat_remains" or bool(find_claims(found))
    prefix = f"V{incident['round']}-"
    incident["evidence"] += [{**e, "id": prefix + e["id"]} for e in found]
    if threat:
        incident["round"] += 1
        incident["stage"] = "contain"
        incident["verification"] = "The threat is still there. Contain the device again."
    else:
        basis = ("The new scan found no known signs of the threat."
                 if evidence is not None or incident["practice"]
                 else "You reported no more signs of the threat. No scan was done.")
        incident["stage"] = "closed"
        incident["verification"] = basis + " This lowers the risk but can't prove everything is clean."
        incident["hardening"] = HARDENING
