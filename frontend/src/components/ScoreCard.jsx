import { scoreLabel, scorePct, scoreTone } from "../utils/format";

export default function ScoreCard({ label, value, subtitle, icon: Icon }) {
  const pct = scorePct(value);
  const tone = scoreTone(value);
  return (
    <div className="metric-card">
      <div className="metric-card-top">
        <span>{label}</span>
        {Icon && <Icon size={15} />}
      </div>
      <div className="metric-value-row">
        <strong>{pct ?? "—"}</strong>
        {pct !== null && <span className={`micro-state ${tone}`}>● {scoreLabel(value)}</span>}
      </div>
      {subtitle && <div className="metric-subtitle">{subtitle}</div>}
    </div>
  );
}
