"""Flowchart steps 2, 5, 6 and 8: containment, severity, playbooks, hardening.

Every action comes from this file. The AI never invents a step or a command.
"""
from .config import CONFIG

CONTAINMENT = [
    "Turn off Wi-Fi and unplug the network cable on the affected device.",
    "If files are being locked right now and you can't disconnect, switch the device off.",
    "Otherwise leave it on, and don't delete anything yet.",
    "Continue on a different, trusted device. Don't type passwords on the affected one.",
]

DEVICE_RULES = {"malware_ran", "persistence", "passwords_exposed"}


def score_severity(claims, threat_returned=False):
    best = {}
    for c in claims:  # count each kind of finding once
        points = CONFIG["severity_points"][c["rule"]] * CONFIG["confidence_weight"][c["confidence"]]
        best[c["rule"]] = max(best.get(c["rule"], 0), points)
    score = min(100, round(sum(best.values())))
    reasons = []
    if "files_encrypted" in best:
        reasons.append("Possible ransomware needs expert help before anything is changed.")
    if threat_returned:
        reasons.append("The threat came back after guided recovery.")
    if score >= CONFIG["escalate_at"]:
        reasons.append("The overall severity is too high for guided recovery.")
    if not claims:
        reasons.append("The evidence doesn't explain what happened, so a person should look.")
    level = "high" if score >= 60 else "medium" if score >= 30 else "low"
    return {"score": score, "level": level,
            "route": "escalate" if reasons else "guided", "reasons": reasons}


def build_plan(route, claims, blast_map):
    steps = []

    def add(title, detail, evidence=()):
        steps.append({"id": f"S{len(steps) + 1}", "title": title, "detail": detail,
                      "evidence": list(evidence), "done": False})

    def secure_accounts():
        for acc in blast_map["accounts"]:
            extra = "" if acc["two_factor"] else " Then turn on two-factor login."
            if acc["type"] == "email":
                extra += " Also check for forwarding rules and recovery details you didn't set."
            if acc["type"] == "bank":
                extra += " Call the number on your card and ask them to watch for unusual payments."
            add(f"Secure {acc['label']}",
                f"At risk because {acc['reason']}. On a trusted device, change the password "
                f"and sign out of all other sessions.{extra}", acc["evidence"])

    if route == "escalate":
        add("Contact an incident response expert",
            "Share the incident report. If you have cyber insurance, call the insurer first.")
        add("Keep the device as it is",
            "Don't reinstall, clean or pay anything until the expert advises you.")
        secure_accounts()
        add("Report the crime",
            "In the US, use ic3.gov. Elsewhere, contact your national cybercrime service.")
        return steps

    secure_accounts()
    if {c["rule"] for c in claims} & DEVICE_RULES:
        proof = sorted({e for c in claims if c["rule"] in DEVICE_RULES for e in c["evidence"]})
        add("Back up personal files", "Copy documents and photos only. Don't copy programs.")
        add("Reset the affected device",
            "Reinstall the operating system. It is safer than removing one program, "
            "because other parts may be hidden.", proof)
    return steps


HARDENING = [
    "Use a password manager instead of saving passwords in the browser.",
    "Turn on two-factor login for email and banking first.",
    "Turn on automatic updates and keep one offline backup.",
    "Check account sign-in activity again over the next few weeks.",
]
