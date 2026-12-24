// Every request to the Python server goes through here.

function explain(detail) {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    const where = detail[0].loc.slice(1).join(" ");
    return detail[0].msg.replace("Value error, ", "") + (where ? ` (${where})` : "");
  }
  return "The request was refused.";
}

async function request(path, method = "GET", body) {
  let response, data;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    data = await response.json();
  } catch {
    throw new Error("Can’t reach the recovery server. Check that it’s running, then try again.");
  }
  if (!response.ok) throw new Error(explain(data.detail));
  return data;
}

const at = (id, rest = "") => `/incidents/${encodeURIComponent(id)}${rest}`;

export const api = {
  scenarios: () => request("/scenarios"),
  incidents: () => request("/incidents"),
  incident: (id) => request(at(id)),
  practise: (scenario) => request("/incidents/practice", "POST", { scenario }),
  create: (answers) => request("/incidents", "POST", answers),
  remove: (id) => request(at(id), "DELETE"),
  contain: (id) => request(at(id, "/contain"), "POST"),
  investigate: (id) => request(at(id, "/investigate"), "POST"),
  finishStep: (id, step) => request(at(id, `/steps/${step}/done`), "POST"),
  undoStep: (id, step) => request(at(id, `/steps/${step}/undo`), "POST"),
  verify: (id, body) => request(at(id, "/verify"), "POST", body),
  reportUrl: (id) => `/api${at(id, "/report")}`,
};

export async function readEvidenceFile(file) {
  try {
    const data = JSON.parse(await file.text());
    if (Array.isArray(data)) return data;
  } catch { /* falls through to the message below */ }
  throw new Error("That file isn’t a list of evidence. Choose the .json file the collector made.");
}
