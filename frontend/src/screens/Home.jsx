import { useEffect, useState } from "react";
import { api } from "../api.js";
import { stageName, when } from "../words.js";

export default function Home({ run, busy, open, go, setError }) {
  const [scenarios, setScenarios] = useState([]);
  const [saved, setSaved] = useState([]);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    let ignore = false;
    Promise.all([api.scenarios(), api.incidents()]).then(
      ([s, i]) => { if (!ignore) { setScenarios(s); setSaved(i); } },
      (e) => { if (!ignore) setError(e.message); },
    );
    return () => { ignore = true; };
  }, [setError]);

  const remove = (id) => run(async () => {
    await api.remove(id);
    setSaved((list) => list.filter((i) => i.id !== id));
    setDeleting(null);
  });

  return (
    <div className="home">
      <section>
        <h1>Been hacked? Take it one step at a time.</h1>
        <p className="lead">Answer a few questions. We’ll show you what the attacker could reach and what to secure first.</p>
        <button className="go" onClick={() => go("new")}>Describe what happened</button>
        <p className="quiet">If you can, use a device that wasn’t hacked.</p>
      </section>
      <section>
        <h2>Practise with a made-up attack</h2>
        <ul className="rows">
          {scenarios.map((s) => (
            <li key={s.id}>
              <button className="pick" disabled={busy} onClick={async () => {
                const i = await run(() => api.practise(s.id));
                if (i) open(i);
              }}>
                <b>{s.title}</b><span>“{s.user_report}”</span>
              </button>
            </li>
          ))}
        </ul>
        {saved.length > 0 && (
          <>
            <h2>Saved on this computer</h2>
            <ul className="rows">
              {saved.map((i) => (
                <li key={i.id} className="saved">
                  <div>
                    <b>{i.title}</b>
                    <span className="quiet">{i.practice ? "Practice, " : ""}{when(i.created)}. Now at: {stageName(i.stage)}</span>
                  </div>
                  {deleting === i.id ? (
                    <div className="buttons">
                      <button className="danger small" disabled={busy} onClick={() => remove(i.id)}>Delete for good</button>
                      <button className="plain small" onClick={() => setDeleting(null)}>Keep</button>
                    </div>
                  ) : (
                    <div className="buttons">
                      <button className="plain small" onClick={() => go(i.id)} aria-label={`Open ${i.title}`}>Open</button>
                      <button className="plain small" onClick={() => setDeleting(i.id)} aria-label={`Delete ${i.title}`}>Delete</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
