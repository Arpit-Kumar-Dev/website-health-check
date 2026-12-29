import { scorePct, scoreTone } from "../utils/format";

export default function ScoreBadge({ value, size = "md" }) {
  const n = scorePct(value);
  return <span className={`score-badge ${size} ${scoreTone(value)}`}>{n === null ? "—" : n}</span>;
}
