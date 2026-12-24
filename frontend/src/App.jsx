import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api.js";
import { STAGES } from "./words.js";
import Home from "./screens/Home.jsx";
import Questions from "./screens/Questions.jsx";
import { Contain, Investigate, Verify } from "./screens/Simple.jsx";
import Recover from "./screens/Recover.jsx";
import Closed from "./screens/Closed.jsx";

const SCREENS = { contain: Contain, investigate: Investigate, recover: Recover, verify: Verify, closed: Closed };
const readHash = () => decodeURIComponent(location.hash.slice(1));

export default function App() {
  // The address holds the place: nothing = home, #new = questions, otherwise an incident id.
  const [place, setPlace] = useState(readHash);
  const [incident, setIncident] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const main = useRef(null);

  useEffect(() => {
    const move = () => { setError(""); setPlace(readHash()); };
    addEventListener("hashchange", move);
    return () => removeEventListener("hashchange", move);
  }, []);

  const isIncident = place !== "" && place !== "new";
  const current = isIncident && incident?.id === place ? incident : null;

  useEffect(() => {
    if (!isIncident || current) return;
    let ignore = false;
    api.incident(place).then((i) => !ignore && setIncident(i), (e) => !ignore && setError(e.message));
    return () => { ignore = true; };
  }, [place, isIncident, current]);

  // Start each new screen at the top, and tell screen readers about it.
  const screen = current ? `${place}:${current.stage}` : place;
  useEffect(() => { scrollTo(0, 0); main.current?.focus({ preventScroll: true }); }, [screen]);

  // Runs one request at a time, so a double tap can't send it twice.
  const run = useCallback(async (action) => {
    if (working.current) return undefined;
    working.current = true;
    setBusy(true);
    setError("");
    try {
      return await action();
    } catch (e) {
      setError(e.message);
      return undefined;
    } finally {
      working.current = false;
      setBusy(false);
    }
  }, []);

  const update = (action) => run(async () => { const next = await action(); setIncident(next); return next; });
  const open = (i) => { setIncident(i); location.hash = i.id; };
  const go = (to) => { location.hash = to; };
  const shared = { run, busy, open, go, setError };
  const Screen = current && SCREENS[current.stage];

  return (
    <>
      <header className="top">
        <a href="#" className="brand">Recovery assistant</a>
        <span>Student prototype. Use made-up details.</span>
      </header>
      {current && (
        <ol className="track" aria-label="Progress">
          {STAGES.map(([key, name], n) => {
            const now = STAGES.findIndex(([k]) => k === current.stage);
            return (
              <li key={key} className={n < now ? "past" : ""} aria-current={n === now ? "step" : undefined}>
                <span>{name}</span>
              </li>
            );
          })}
        </ol>
      )}
      {error && (
        <div className="error" role="alert">
          <p>{error}</p>
          <button className="quiet-button" onClick={() => setError("")}>Dismiss</button>
        </div>
      )}
      <main ref={main} tabIndex={-1} aria-busy={busy}>
        {place === "" && <Home {...shared} />}
        {place === "new" && <Questions {...shared} />}
        {Screen && <Screen key={screen} incident={current} update={update} {...shared} />}
        {isIncident && !current && (error
          ? <button className="plain" onClick={() => go("")}>Go to the start</button>
          : <p>Opening your incident…</p>)}
      </main>
    </>
  );
}
