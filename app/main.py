from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import storage
from . import workflow as wf
from .config import ROOT
from .models import Questionnaire, Rescan
from .questionnaire import build_case
from .report import build_report

app = FastAPI(title="Cyberattack recovery assistant")
# There is no login, so only answer requests made to this computer.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"])
DIST = ROOT / "frontend" / "dist"  # the built React app
app.mount("/assets", StaticFiles(directory=DIST / "assets", check_dir=False), name="assets")


class Practice(BaseModel):
    scenario: str


@app.exception_handler(wf.WrongStage)
def wrong_stage(_: Request, error: wf.WrongStage):
    return JSONResponse(status_code=409, content={"detail": str(error)})


def load(incident_id):
    incident = storage.load(incident_id)
    if incident is None:
        raise HTTPException(404, "Incident not found")
    return incident


def saved(incident):
    storage.save(incident)
    return incident


@app.get("/")
def page():
    if not (DIST / "index.html").is_file():
        raise HTTPException(503, "Build the interface first: cd frontend, npm install, npm run build")
    return FileResponse(DIST / "index.html")


@app.get("/api/scenarios")
def scenarios():
    return [{"id": k, "title": s["title"], "user_report": s["user_report"]}
            for k, s in sorted(wf.SCENARIOS.items())]


@app.get("/api/incidents")
def list_incidents():
    return [{k: i[k] for k in ("id", "title", "stage", "created", "practice")} for i in storage.load_all()]


@app.post("/api/incidents/practice")
def create_practice(body: Practice):
    if body.scenario not in wf.SCENARIOS:
        raise HTTPException(404, "Scenario not found")
    return saved(wf.report(wf.SCENARIOS[body.scenario], practice=True))


@app.post("/api/incidents")
def create(body: Questionnaire):
    return saved(wf.report(build_case(body), practice=False))


@app.get("/api/incidents/{incident_id}")
def read(incident_id: str):
    return load(incident_id)


@app.delete("/api/incidents/{incident_id}")
def delete(incident_id: str):
    if not storage.delete(incident_id):
        raise HTTPException(404, "Incident not found")
    return {"deleted": incident_id}


@app.post("/api/incidents/{incident_id}/contain")
def contain(incident_id: str):
    incident = load(incident_id)
    wf.contain(incident)
    return saved(incident)


@app.post("/api/incidents/{incident_id}/investigate")
def investigate(incident_id: str):
    incident = load(incident_id)
    wf.investigate(incident)
    return saved(incident)


@app.post("/api/incidents/{incident_id}/steps/{step_id}/done")
def finish_step(incident_id: str, step_id: str):
    incident = load(incident_id)
    try:
        wf.finish_step(incident, step_id)
    except KeyError:
        raise HTTPException(404, "Step not found")
    return saved(incident)


@app.post("/api/incidents/{incident_id}/steps/{step_id}/undo")
def undo_step(incident_id: str, step_id: str):
    incident = load(incident_id)
    try:
        wf.undo_step(incident, step_id)
    except KeyError:
        raise HTTPException(404, "Step not found")
    return saved(incident)


@app.post("/api/incidents/{incident_id}/verify")
def verify(incident_id: str, body: Rescan):
    incident = load(incident_id)
    evidence = None
    if body.evidence is not None:
        evidence = [{**e.model_dump(), "time": e.time.isoformat()} for e in body.evidence]
    wf.verify(incident, body.outcome, evidence)
    return saved(incident)


@app.get("/api/incidents/{incident_id}/report", response_class=HTMLResponse)
def report(incident_id: str):
    incident = load(incident_id)
    if "claims" not in incident:
        raise HTTPException(409, "Investigate the incident before making a report.")
    return build_report(incident)
