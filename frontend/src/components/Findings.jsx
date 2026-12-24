import { useRef, useState } from "react";
import { api } from "../api.js";
import { SURE, evidenceTime, sourceName } from "../words.js";
import AttackMap from "./AttackMap.jsx";

export function Proofs({ ids, show }) {
  if (!ids.length) return null;
  return (
    <div className="proofs">
      {ids.map((id) => <button key={id} className="proof" onClick={() => show(id)}>Proof {id}</button>)}
    </div>
  );
}

const TABS = [["map", "What’s at risk"], ["claims", "What happened"], ["timeline", "Timeline"]];

export default function Findings({ incident, show }) {
  const [tab, setTab] = useState("map");
  const buttons = useRef({});

  function onKey(e) {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const n = (TABS.findIndex(([k]) => k === tab) + move + TABS.length) % TABS.length;
    setTab(TABS[n][0]);
    buttons.current[TABS[n][0]].focus();
  }

  return (
    <section className="findings" aria-label="Findings">
      <div className="tabs" role="tablist" onKeyDown={onKey}>
        {TABS.map(([key, name]) => (
          <button key={key} ref={(el) => { buttons.current[key] = el; }} role="tab" id={`tab-${key}`}
            aria-selected={tab === key} aria-controls="panel" tabIndex={tab === key ? 0 : -1} onClick={() => setTab(key)}>{name}</button>
        ))}
      </div>
      <div role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`}>
        {tab === "map" && <AttackMap map={incident.map} show={show} />}
        {tab === "claims" && (
          <>
            <ul className="rows">
              {incident.claims.map((c) => (
                <li key={c.id}><p><b>{SURE[c.confidence]}:</b> {c.text}</p><Proofs ids={c.evidence} show={show} /></li>
              ))}
              {!incident.claims.length && <li>We don’t have enough evidence to say what happened.</li>}
            </ul>
            <p className="quiet">{incident.written_by === "ai"
              ? "AI worded these findings. Fixed rules checked them against the evidence."
              : "Fixed rules wrote these findings, without AI."} Confirmed means two separate sources agree.</p>
          </>
        )}
        {tab === "timeline" && (
          <ol className="rows timeline">
            {incident.timeline.map((e) => (
              <li key={e.id}>
                <span className="quiet">{evidenceTime(e)}</span>
                <div><p>{e.detail}</p><span className="quiet">{e.id}, from {sourceName(e.source)}</span></div>
              </li>
            ))}
            {!incident.timeline.length && <li>No evidence was collected.</li>}
          </ol>
        )}
      </div>
      <a className="report" href={api.reportUrl(incident.id)} target="_blank" rel="noreferrer">Open a report to print or share</a>
    </section>
  );
}
