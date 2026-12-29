import { statusTone } from "../utils/format";

export default function StatusBadge({ status }) {
  const tone = statusTone(status);
  return <span className={`status-badge ${tone}`}>{String(status || "unknown").replace(/_/g, " ")}</span>;
}
