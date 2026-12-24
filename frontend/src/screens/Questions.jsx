import { useEffect, useRef, useState } from "react";
import { api, readEvidenceFile } from "../api.js";

const TYPES = { email: "Email", bank: "Bank", work: "Work", shopping: "Shopping", social: "Social media", other: "Other" };
const PAGES = ["What happened", "Your accounts", "How they connect", "Evidence"];
const EMPTY = { description: "", device: "My computer", hacked: "", ran_suspicious_program: false, files_locked: false, accounts: [] };
const DRAFT = "recovery-draft"; // kept only until this browser tab closes

function loadDraft() {
  try { return { ...EMPTY, ...JSON.parse(sessionStorage.getItem(DRAFT)) }; } catch { return EMPTY; }
}

function Tick({ checked, onChange, children }) {
  return (
    <label className="tick">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export default function Questions({ run, busy, open, go, setError }) {
  const [a, setA] = useState(loadDraft);
  const [page, setPage] = useState(0);
  const [file, setFile] = useState(null);
  const heading = useRef(null);
  useEffect(() => setError(""), [a, file, setError]); // fixing something clears the old message

  useEffect(() => { try { sessionStorage.setItem(DRAFT, JSON.stringify(a)); } catch { /* storage is optional */ } }, [a]);

  const set = (key, value) => setA((old) => ({ ...old, [key]: value }));
  // Accounts point at each other by key, so renaming one can't break a link.
  const setAccount = (key, change) =>
    set("accounts", a.accounts.map((x) => (x.key === key ? { ...x, ...change } : x)));
  const nameOf = (key) => a.accounts.find((x) => x.key === key)?.name.trim() || null;

  function addAccount(type) {
    const names = new Set(a.accounts.map((x) => x.name));
    let name = TYPES[type], n = 2;
    while (names.has(name)) name = `${TYPES[type]} ${n++}`;
    set("accounts", [...a.accounts, {
      key: `${Date.now()}-${a.accounts.length}`, name, type, two_factor: false, saved_on_device: false,
      signed_in_on_device: false, strange_activity: false, resets_through: "", same_password_as: "",
    }]);
  }

  function removeAccount(key) {
    setA((old) => ({
      ...old,
      hacked: old.hacked === key ? "" : old.hacked,
      accounts: old.accounts.filter((x) => x.key !== key).map((x) => ({
        ...x,
        resets_through: x.resets_through === key ? "" : x.resets_through,
        same_password_as: x.same_password_as === key ? "" : x.same_password_as,
      })),
    }));
  }

  function problem() {
    if (page !== 1) return "";
    const names = a.accounts.map((x) => x.name.trim());
    if (!names.length) return "Add at least one account. Start with your email.";
    if (names.includes("")) return "Give every account a name.";
    if (new Set(names).size !== names.length) return "Give each account a different name.";
    return "";
  }

  function turn(to) {
    if (to > page) {
      const wrong = problem();
      if (wrong) return setError(wrong);
    }
    setError("");
    setPage(to);
    scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }

  async function submit() {
    const incident = await run(async () => api.create({
      description: a.description.trim(),
      device: a.device.trim() || "My computer",
      hacked_account: nameOf(a.hacked),
      ran_suspicious_program: a.ran_suspicious_program,
      files_locked: a.files_locked,
      accounts: a.accounts.map(({ key, ...x }) => ({
        ...x, name: x.name.trim(),
        resets_through: nameOf(x.resets_through), same_password_as: nameOf(x.same_password_as),
      })),
      evidence: file ? await readEvidenceFile(file) : [],
    }));
    if (incident) {
      try { sessionStorage.removeItem(DRAFT); } catch { /* storage is optional */ }
      open(incident);
    }
  }

  const choose = (x, key, label) => (
    <label>{label}
      <select value={x[key]} onChange={(e) => setAccount(x.key, { [key]: e.target.value })}>
        <option value="">None, or not sure</option>
        {a.accounts.filter((o) => o.key !== x.key).map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
      </select>
    </label>
  );

  return (
    <div className="narrow">
      <p className="quiet">Question page {page + 1} of {PAGES.length}</p>
      <h1 ref={heading} tabIndex={-1}>{PAGES[page]}</h1>

      {page === 0 && (
        <>
          <p>Guesses are fine. Your answers are saved on this computer without encryption, so don’t include passwords or card numbers.</p>
          <label>In your own words
            <textarea rows={4} maxLength={1000} value={a.description} onChange={(e) => set("description", e.target.value)} />
          </label>
          <label>What do you call the affected device?
            <input type="text" maxLength={60} value={a.device} onChange={(e) => set("device", e.target.value)} />
          </label>
          <Tick checked={a.ran_suspicious_program} onChange={(v) => set("ran_suspicious_program", v)}>I opened a program or file I don’t trust</Tick>
          <Tick checked={a.files_locked} onChange={(v) => set("files_locked", v)}>My files won’t open, or something is demanding payment</Tick>
        </>
      )}

      {page === 1 && (
        <>
          <p>Add the accounts that matter most to you. Never type a password here.</p>
          <div className="buttons" role="group" aria-label="Add an account">
            {Object.entries(TYPES).map(([type, name]) => (
              <button key={type} className="plain small" disabled={a.accounts.length >= 40} onClick={() => addAccount(type)}>Add {name.toLowerCase()}</button>
            ))}
          </div>
          {a.accounts.map((x) => (
            <fieldset key={x.key} className="account">
              <legend>{x.name.trim() || "Unnamed account"}</legend>
              <div className="pair">
                <label>Name<input type="text" maxLength={60} value={x.name} onChange={(e) => setAccount(x.key, { name: e.target.value })} /></label>
                <label>Type
                  <select value={x.type} onChange={(e) => setAccount(x.key, { type: e.target.value })}>
                    {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
              </div>
              <Tick checked={x.two_factor} onChange={(v) => setAccount(x.key, { two_factor: v })}>Two-factor login is on</Tick>
              <Tick checked={x.signed_in_on_device} onChange={(v) => setAccount(x.key, { signed_in_on_device: v })}>I was signed in on the affected device</Tick>
              <Tick checked={x.saved_on_device} onChange={(v) => setAccount(x.key, { saved_on_device: v })}>Its password was saved on the affected device</Tick>
              <Tick checked={x.strange_activity} onChange={(v) => setAccount(x.key, { strange_activity: v })}>I’ve seen activity I don’t recognise</Tick>
              <button className="quiet-button" onClick={() => removeAccount(x.key)}>Remove {x.name.trim() || "account"}</button>
            </fieldset>
          ))}
        </>
      )}

      {page === 2 && (
        <>
          <p>One account can open another. This is how attackers spread.</p>
          <label>What was hacked first?
            <select value={a.hacked} onChange={(e) => set("hacked", e.target.value)}>
              <option value="">{a.device.trim() || "The device"}, or not sure</option>
              {a.accounts.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
            </select>
          </label>
          {a.accounts.length < 2 && <p>You’ve added one account, so there is nothing to connect.</p>}
          {a.accounts.length > 1 && a.accounts.map((x) => (
            <fieldset key={x.key} className="account">
              <legend>{x.name}</legend>
              <div className="pair">
                {choose(x, "resets_through", "Password resets go to")}
                {choose(x, "same_password_as", "Shares a password with")}
              </div>
            </fieldset>
          ))}
        </>
      )}

      {page === 3 && (
        <>
          <p>If you ran the evidence collector, add its file. If not, skip this and we’ll use your answers.</p>
          <label>Evidence file (.json)
            <input type="file" accept=".json,application/json" onChange={(e) => setFile(e.target.files[0] ?? null)} />
          </label>
          <p>You added {a.accounts.length} {a.accounts.length === 1 ? "account" : "accounts"}: {a.accounts.map((x) => x.name).join(", ")}.</p>
        </>
      )}

      <div className="buttons foot">
        {page < 3
          ? <button className="go" onClick={() => turn(page + 1)}>Continue</button>
          : <button className="go" disabled={busy} onClick={submit}>{busy ? "Saving…" : "Start recovery"}</button>}
        <button className="plain" onClick={() => (page ? turn(page - 1) : go(""))}>Back</button>
      </div>
    </div>
  );
}
