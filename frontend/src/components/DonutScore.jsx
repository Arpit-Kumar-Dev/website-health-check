import { useMemo, useState } from "react";
import { scorePct } from "../utils/format";

const COLORS = ["#27d67c", "#5ca8ff", "#f7b928", "#ff2d4b"];

/** Clean SVG score ring + optional category legend with hover. */
export default function DonutScore({
  value,
  label = "Overall",
  size = 160,
  segments = null,
}) {
  const [hover, setHover] = useState(null);
  const overall = scorePct(value);
  const items = useMemo(() => {
    if (!Array.isArray(segments) || !segments.length) return [];
    return segments.map((s, i) => ({
      key: s.key || `s${i}`,
      label: s.label || `Item ${i + 1}`,
      color: s.color || COLORS[i % COLORS.length],
      pct: scorePct(s.value) ?? 0,
    }));
  }, [segments]);

  const displayPct = hover?.pct ?? overall ?? (items.length ? Math.round(items.reduce((a, b) => a + b.pct, 0) / items.length) : 0);
  const displayLabel = hover?.label ?? label;
  const stroke = hover?.color || (displayPct >= 90 ? "#27d67c" : displayPct >= 75 ? "#f7b928" : "#ff2d4b");

  const r = 54;
  const c = 2 * Math.PI * r;
  const dash = (Math.max(0, Math.min(100, displayPct)) / 100) * c;

  return (
    <div className="donut-wrap" style={{ width: size }}>
      <div
        className={`donut-svg-wrap ${hover ? "is-hover" : ""}`}
        style={{ width: size, height: size }}
        onMouseLeave={() => setHover(null)}
      >
        <svg viewBox="0 0 140 140" width={size} height={size} className="donut-svg">
          <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="12" />
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={stroke}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c}`}
            transform="rotate(-90 70 70)"
            className="donut-progress"
          />
        </svg>
        <div className="donut-inner donut-inner-abs">
          <strong style={{ color: stroke }}>{displayPct ?? "—"}</strong>
          <span>{displayLabel}</span>
        </div>
        {hover && (
          <div className="donut-tooltip" style={{ borderColor: hover.color }}>
            <span className="donut-swatch" style={{ background: hover.color }} />
            <div>
              <strong>{hover.label}</strong>
              <small>{hover.pct} / 100</small>
            </div>
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="donut-legend">
          {items.map((item) => (
            <button
              type="button"
              key={item.key}
              className={`donut-legend-item ${hover?.key === item.key ? "active" : ""}`}
              onMouseEnter={() => setHover(item)}
              onFocus={() => setHover(item)}
              onMouseLeave={() => setHover(null)}
              onBlur={() => setHover(null)}
            >
              <span className="donut-swatch" style={{ background: item.color }} />
              <span className="donut-legend-copy">
                <em>{item.label}</em>
                <b>{item.pct}</b>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
