# Cyberattack recovery assistant: starter

The full recovery workflow running on two made-up attacks. Nothing on your computer is scanned.

## Run it
Needs Python 3.10 or newer.

    python -m venv .venv
    .venv\Scripts\activate          (Windows)
    source .venv/bin/activate       (Mac or Linux)
    pip install -r requirements.txt
    python -m uvicorn app.main:app --reload

Open http://127.0.0.1:8000. Run the tests with `python -m pytest`.

## Where each flowchart step lives
| Flowchart step | Code |
|---|---|
| Report the incident | `workflow.report` |
| Contain the damage | `workflow.contain`, text in `recovery.py` |
| Collect evidence | fake files in `data/`, later `collector/` |
| Analyse and build timeline | `analysis.py` |
| Blast radius map | `blast_radius.py` |
| Score the severity | `recovery.score_severity` |
| Guided recovery or escalate | `recovery.build_plan` |
| Verify, loop back if needed | `workflow.verify` |
| Harden and monitor | `recovery.HARDENING` |

## What is fake or missing
- Evidence and rescan results come from `data/*.json`.
- `analysis.explain` is a placeholder. No LLM is connected.
- `collector/collect_windows.py` has not been tested on Windows. Use a test VM.
- Severity points and map strengths are guesses for you to tune and justify.
- No database, login or encryption yet. Don't put real people's data in it.

## What to build next
**Person A:** test the collector in a VM, add a clean baseline, then YARA and Sigma rules.
**Person B:** build the account questionnaire, connect an LLM in `explain`, then move to React and PostgreSQL.
# CyberResQ
