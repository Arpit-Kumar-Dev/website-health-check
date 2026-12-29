export function scorePct(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  const n = Number(value);
  return n <= 1 ? Math.round(n * 100) : Math.round(n);
}

export function scoreLabel(value) {
  const n = scorePct(value);
  if (n === null) return "—";
  if (n >= 90) return "Excellent";
  if (n >= 75) return "Good";
  if (n >= 50) return "Needs work";
  return "Poor";
}

export function scoreTone(value) {
  const n = scorePct(value);
  if (n === null) return "neutral";
  if (n >= 90) return "good";
  if (n >= 75) return "warn";
  return "bad";
}

export function formatDate(value, withTime = false) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, withTime
    ? { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }
    : { month: "short", day: "numeric", year: "numeric" });
}

export function formatMs(value) {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  if (n < 1000) return `${Math.round(n)} ms`;
  return `${(n / 1000).toFixed(2)} s`;
}

export function formatBytes(value) {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i += 1; }
  return `${v.toFixed(v >= 100 ? 0 : 1)} ${units[i]}`;
}

export function hostnameFromUrl(url = "") {
  try { return new URL(url).hostname; } catch { return url; }
}

export function statusTone(status) {
  const s = String(status || "").toLowerCase();
  if (["complete", "completed", "published", "done", "success"].includes(s)) return "good";
  if (["processing", "collecting", "validating", "queued", "draft"].includes(s)) return "warn";
  if (["failed", "archived", "error"].includes(s)) return "bad";
  return "neutral";
}

export function slugify(text) {
  return String(text || "")
    .toLowerCase().trim().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-");
}
