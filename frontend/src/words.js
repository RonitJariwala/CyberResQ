export const STAGES = [
  ["contain", "Contain"], ["investigate", "Investigate"], ["recover", "Recover"],
  ["verify", "Check"], ["closed", "Stay safe"],
];
export const stageName = (stage) => STAGES.find(([key]) => key === stage)?.[1] ?? stage;

export const SURE = { confirmed: "Confirmed", likely: "Likely", possible: "Possible" };
const TIME = { collected_at: "Seen ", reported_at: "Reported " };

export const when = (iso) =>
  new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
export const evidenceTime = (e) => (TIME[e.time_meaning] ?? "") + when(e.time);
export const sourceName = (source) =>
  source === "user_report" ? "What you told us" : source.replaceAll("_", " ");
