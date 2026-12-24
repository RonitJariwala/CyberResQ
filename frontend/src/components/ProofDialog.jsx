import { useEffect, useRef, useState } from "react";
import { SURE, evidenceTime, sourceName } from "../words.js";

// Returns [show(id), dialog]. The browser's own <dialog> handles focus and Escape.
export default function useProof(incident) {
  const [id, setId] = useState(null);
  const box = useRef(null);
  const e = incident.timeline.find((x) => x.id === id);

  useEffect(() => { if (e && !box.current.open) box.current.showModal(); }, [e]);

  const dialog = e && (
    <dialog ref={box} aria-labelledby="proof-title" onClose={() => setId(null)}
      onClick={(ev) => ev.target === box.current && box.current.close()}>
      <div className="dialog-body">
        <h2 id="proof-title">Proof {e.id}</h2>
        <p className="lead">{e.detail}</p>
        <dl>
          <dt>When</dt><dd>{evidenceTime(e)}</dd>
          <dt>Source</dt><dd>{sourceName(e.source)}</dd>
          <dt>Used for</dt>
          <dd>{incident.claims.filter((c) => c.evidence.includes(e.id)).map((c) => (
            <p key={c.id}>{c.text} ({SURE[c.confidence].toLowerCase()})</p>
          ))}{!incident.claims.some((c) => c.evidence.includes(e.id)) && "The timeline only"}</dd>
        </dl>
        <button className="go" onClick={() => box.current.close()}>Close</button>
      </div>
    </dialog>
  );
  return [setId, dialog];
}
