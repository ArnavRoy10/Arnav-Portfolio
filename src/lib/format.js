export function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatMonth(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

export function range(start, end, current) {
  const left = formatMonth(start) || "—";
  if (current) return `${left} — Present`;
  const right = formatMonth(end);
  return right ? `${left} — ${right}` : left;
}

export function relativeTime(value) {
  if (!value) return "";
  const then = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  const diff = Date.now() - then.getTime();
  const minutes = Math.round(diff / 60000);
  if (Number.isNaN(minutes)) return value;
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}

export const levelLabel = (level) =>
  ["", "Learning", "Familiar", "Proficient", "Advanced", "Expert"][Math.min(5, Math.max(1, level || 1))];
