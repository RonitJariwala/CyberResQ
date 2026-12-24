import Findings from "../components/Findings.jsx";
import useProof from "../components/ProofDialog.jsx";

export default function Closed({ incident, go }) {
  const [showProof, dialog] = useProof(incident);
  return (
    <>
      <div className="split">
        <section>
          <h1>Recovery finished</h1>
          <p className="lead">{incident.verification}</p>
          <h2>Keep it from happening again</h2>
          <ul className="advice">{incident.hardening.map((h) => <li key={h}>{h}</li>)}</ul>
          <button className="plain" onClick={() => go("")}>Back to the start</button>
        </section>
        <Findings incident={incident} show={showProof} />
      </div>
      {dialog}
    </>
  );
}
