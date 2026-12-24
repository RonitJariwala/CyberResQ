import { useState } from "react";
import { api, readEvidenceFile } from "../api.js";

export function Contain({ incident, update, busy }) {
  const [done, setDone] = useState([]);
  const toggle = (n) => setDone((d) => (d.includes(n) ? d.filter((x) => x !== n) : [...d, n]));
  return (
    <div className="narrow">
      <h1>Stop the damage first</h1>
      {incident.verification && <p className="warn">{incident.verification}</p>}
      <p>Tick these off as you go. Skip any that don’t apply to you.</p>
      <ul className="checks">
        {incident.containment.map((text, n) => (
          <li key={text}>
            <label className="tick big">
              <input type="checkbox" checked={done.includes(n)} onChange={() => toggle(n)} /><span>{text}</span>
            </label>
          </li>
        ))}
      </ul>
      <button className="go" disabled={busy} onClick={() => update(() => api.contain(incident.id))}>The damage is contained</button>
    </div>
  );
}

export function Investigate({ incident, update, busy }) {
  return (
    <div className="narrow">
      <h1>Find out what happened</h1>
      <p className="lead">We’ll build a timeline and work out which accounts are at risk. This doesn’t change anything on your device.</p>
      <button className="go" disabled={busy} onClick={() => update(() => api.investigate(incident.id))}>{busy ? "Investigating…" : "Investigate"}</button>
    </div>
  );
}

export function Verify({ incident, update, run, busy }) {
  const [file, setFile] = useState(null);
  const send = (body) => update(() => api.verify(incident.id, body));
  const last = incident.plan.at(-1);
  return (
    <div className="narrow">
      <h1>Check that it worked</h1>
      <p className="lead">{incident.practice
        ? "This is practice, so choose the result you want to see."
        : "Look again for strange sign-ins, unknown programs and anything else you noticed at the start."}</p>
      <div className="buttons">
        <button className="go" disabled={busy} onClick={() => send({ outcome: "clean" })}>Nothing found</button>
        <button className="plain" disabled={busy} onClick={() => send({ outcome: "threat_remains" })}>The threat is still there</button>
      </div>
      {!incident.practice && (
        <>
          <h2>Have a new evidence file?</h2>
          <label>Evidence file (.json)
            <input type="file" accept=".json,application/json" onChange={(e) => setFile(e.target.files[0] ?? null)} />
          </label>
          <button className="plain" disabled={busy || !file} onClick={async () => {
            const evidence = await run(() => readEvidenceFile(file));
            if (evidence) await send({ evidence });
          }}>Check this file</button>
        </>
      )}
      <h2>Not finished yet?</h2>
      <button className="quiet-button" disabled={busy} onClick={() => update(() => api.undoStep(incident.id, last.id))}>
        Go back to “{last.title}”
      </button>
    </div>
  );
}
