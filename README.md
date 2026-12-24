# Cyberattack recovery assistant

A student prototype that turns evidence from a hacked device into a plain-language
map of what to secure first, then guides recovery one step at a time.

## Run it
Needs Python 3.10 or newer.

    python -m venv .venv
    .venv\Scripts\activate          (Windows)
    source .venv/bin/activate       (Mac or Linux)
    pip install -r requirements-dev.txt
    python -m uvicorn app.main:app --reload

Open http://127.0.0.1:8000. Run the tests with `python -m pytest`.
You don't need Node.js for this, because the built interface is included.

## Change the interface
Needs Node.js 22.12 or newer (or 20.19+). Keep the Python server running, then in a second terminal:

    cd frontend
    npm install
    npm run dev

Open the address it prints (usually http://localhost:5173). Changes show up as you save.
When you're done, run `npm run build` so the main app at port 8000 uses them.
`npm test` checks the map layout.

## Files
| File | What it does |
|---|---|
| `config.json` | Every score and weight in one place |
| `app/main.py` | Web API |
| `app/workflow.py` | The flowchart: stages and the order they must happen in |
| `app/models.py` | Checks incoming data |
| `app/questionnaire.py` | Turns answers into accounts, links and evidence |
| `app/analysis.py` | Detection rules, confidence, and the check on AI wording |
| `app/explainer.py` | Optional LLM |
| `app/blast_radius.py` | The map and the order to secure accounts |
| `app/recovery.py` | Containment, severity, recovery steps, prevention |
| `app/report.py` | Printable incident report |
| `app/storage.py` | SQLite storage |
| `frontend/src/App.jsx` | Chooses which screen to show and handles errors |
| `frontend/src/screens/` | One file for each part of the journey |
| `frontend/src/components/` | The map, findings and proof window |
| `frontend/src/mapLayout.js` | Where things go on the map, for wide and phone screens |
| `frontend/src/api.js` | Every request to the Python server |
| `frontend/src/styles.css` | Colours, type and layout |
| `frontend/dist/` | The built interface. Don't edit it by hand |
| `collector/` | Read-only Windows evidence collector (untested on Windows) |
| `data/`, `examples/` | Practice attacks and a sample evidence file |
| `docs/` | Design, evaluation plan and task split |

## Turn on the AI (optional)
It is off by default because it sends findings and evidence text to an outside company.
Email addresses are hidden first, but other personal details may remain. Use made-up data.

    pip install anthropic

Then set `RECOVERY_USE_LLM=1` and `ANTHROPIC_API_KEY` before starting the server.
`RECOVERY_MODEL` changes the model. If the AI fails, the app uses the rule wording.

## Known limits
- No login and no encryption. Run it on your own computer with made-up data only.
- The collector can't see programs reading browser passwords, so real evidence reaches
  "suspected" on the map, not "proven", until you add Windows file auditing.
- Weights are guesses until you evaluate them.
- A clean check lowers the risk. It never proves a device is clean.
