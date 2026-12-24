"""Turns questionnaire answers into a case with the same shape as data/*.json."""
from datetime import datetime, timezone

from .config import CONFIG


def build_case(q):
    ids = {a.name: f"acc{n}" for n, a in enumerate(q.accounts, 1)}
    links = []

    def link(source, target, kind):
        if source != target:
            links.append({"from": source, "to": target, "kind": kind})

    for a in q.accounts:
        me = ids[a.name]
        if a.saved_on_device:
            link("device", me, "saved_password")
        if a.signed_in_on_device:
            link("device", me, "active_session")
        if a.resets_through:
            link(ids[a.resets_through], me, "email_reset")
        if a.same_password_as:
            link(ids[a.same_password_as], me, "reused_password")
            link(me, ids[a.same_password_as], "reused_password")

    now = datetime.now(timezone.utc).isoformat()
    evidence = [{**e.model_dump(), "time": e.time.isoformat()} for e in q.evidence]

    def reported(kind, actor, detail):
        evidence.append({"id": f"You {sum(e['source'] == 'user_report' for e in evidence) + 1}",
                         "time": now, "time_meaning": "reported_at", "source": "user_report",
                         "type": kind, "actor": actor, "detail": detail})

    if q.ran_suspicious_program:
        reported("untrusted_process", "the suspicious program", "You said you ran a program you don't trust")
    if q.files_locked:
        reported("mass_file_change", "the locked files", "You said your files are locked or ask for payment")
    for a in q.accounts:
        if a.strange_activity:
            reported("unfamiliar_login", ids[a.name], f"You saw activity you don't recognise on {a.name}")

    return {
        "title": "Your incident", "user_report": q.description,
        "device": {"id": "device", "label": q.device},
        "origin": ids[q.hacked_account] if q.hacked_account else "device",
        "accounts": [{"id": ids[a.name], "label": a.name, "impact": CONFIG["impact"][a.type],
                      "type": a.type, "two_factor": a.two_factor} for a in q.accounts],
        "links": links, "evidence": evidence,
    }
