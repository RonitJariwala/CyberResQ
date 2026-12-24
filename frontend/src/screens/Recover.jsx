import { useState } from "react";
import { api } from "../api.js";
import Findings, { Proofs } from "../components/Findings.jsx";
import useProof from "../components/ProofDialog.jsx";

export default function Recover({ incident, update, busy }) {
  const { plan, severity } = incident;
  const [chosen, setChosen] = useState(null);
  const [showProof, dialog] = useProof(incident);
  // The chosen step, unless it's finished. Otherwise the first unfinished one.
  const step = plan.find((s) => s.id === chosen && !s.done) ?? plan.find((s) => !s.done);
  const finished = plan.filter((s) => s.done).length;

  return (
    <>
      <div className="split">
        <section className="steps" aria-label="Recovery steps">
          <h1>{severity.route === "escalate" ? "Get a person to help with this" : "You can recover from this"}</h1>
          <p>Severity is <b className={severity.level}>{severity.level}</b> ({severity.score} out of 100). {severity.reasons.join(" ")}</p>
          <div className="now" aria-live="polite">
            <h2>{step.title}</h2>
            <p>{step.detail}</p>
            <Proofs ids={step.evidence} show={showProof} />
            <button className="go" disabled={busy} onClick={() => update(() => api.finishStep(incident.id, step.id))}>I’ve done this</button>
          </div>
          <h2>All steps</h2>
          <progress max={plan.length} value={finished} aria-label="Steps finished" />
          <p className="quiet">{finished} of {plan.length} finished</p>
          <ol className="plan">
            {plan.map((s) => (
              <li key={s.id} className={s.done ? "done" : s === step ? "current" : ""}>
                {s.done ? (
                  <>
                    <span>{s.title}<span className="sr"> (finished)</span></span>
                    <button className="quiet-button" disabled={busy} aria-label={`Undo ${s.title}`} onClick={() => update(() => api.undoStep(incident.id, s.id))}>Undo</button>
                  </>
                ) : (
                  <button className="jump" aria-current={s === step ? "step" : undefined} onClick={() => setChosen(s.id)}>{s.title}</button>
                )}
              </li>
            ))}
          </ol>
        </section>
        <Findings incident={incident} show={showProof} />
      </div>
      {dialog}
    </>
  );
}
