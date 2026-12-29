import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Copy, Search } from "lucide-react";
import Brand from "../components/Brand";
import { api, getErrorMessage } from "../api/client";

const METRICS = [
  ["performance", "Performance"],
  ["accessibility", "Accessibility"],
  ["bestPractices", "Best practices"],
  ["seo", "SEO"],
];

function toneOf(value) {
  if (value == null) return "na";
  if (value >= 90) return "good";
  if (value >= 50) return "ok";
  return "poor";
}

function plainText(value) {
  return String(value || "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

function pageLabel(page) {
  if (page.path) return page.path;
  try {
    const path = new URL(page.url).pathname;
    return path || "/";
  } catch {
    return page.url || "Page";
  }
}

function average(scores) {
  if (!scores) return null;
  const values = METRICS.map(([key]) => scores[key]).filter((value) => value != null);
  if (!values.length) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function useCount(value) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (value == null) {
      setShown(0);
      return undefined;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / 700);
      setShown(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return value == null ? null : shown;
}

function ScoreRing({ value, tone }) {
  const radius = 46;
  const length = 2 * Math.PI * radius;
  const shown = useCount(value);
  const offset = length * (1 - (value || 0) / 100);
  return (
    <div className={`guest-ring ${tone}`} aria-label={shown == null ? "Overall score unavailable" : `Overall ${shown}`}>
      <div className="guest-ring-face">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r={radius} className="guest-ring-track" />
          <circle
            key={value}
            cx="60"
            cy="60"
            r={radius}
            className="guest-ring-arc"
            style={{ strokeDasharray: length, strokeDashoffset: offset }}
          />
        </svg>
        <strong>{shown == null ? "—" : shown}</strong>
      </div>
      <span>Overall</span>
    </div>
  );
}

export default function GuestReport() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [device, setDevice] = useState("mobile");
  const [focus, setFocus] = useState("performance");
  const [openIssue, setOpenIssue] = useState("");
  const [pageQuery, setPageQuery] = useState("");
  const [pageFilter, setPageFilter] = useState("all");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    api.get(`/api/reports/${token}`)
      .then((r) => { if (alive) setData(r.data); })
      .catch((e) => { if (alive) setError(getErrorMessage(e, "Report not found")); });
    return () => { alive = false; };
  }, [token]);

  const scores = data ? (device === "desktop" ? data.desktop : data.mobile) : null;
  const other = data ? (device === "desktop" ? data.mobile : data.desktop) : null;
  const overall = average(scores);
  const focusValue = scores?.[focus];
  const otherValue = other?.[focus];
  const focusLabel = METRICS.find(([key]) => key === focus)?.[1] || "Score";
  const delta = focusValue != null && otherValue != null ? focusValue - otherValue : null;

  const pages = useMemo(() => {
    const query = pageQuery.trim().toLowerCase();
    return (data?.pages || []).filter((page) => {
      const label = pageLabel(page).toLowerCase();
      const status = String(page.crawl_status || "").toLowerCase();
      if (pageFilter !== "all" && status !== pageFilter) return false;
      return !query || label.includes(query);
    });
  }, [data, pageQuery, pageFilter]);

  const statuses = useMemo(() => {
    const set = new Set((data?.pages || []).map((page) => String(page.crawl_status || "").toLowerCase()).filter(Boolean));
    return ["all", ...set];
  }, [data]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="guest-report">
      <div className="guest-glow guest-glow-a" />
      <div className="guest-glow guest-glow-b" />
      <header className="guest-report-nav">
        <Brand />
        <span className="guest-nav-note">Public report</span>
      </header>

      {!data && !error && <p className="guest-report-status">Loading your report…</p>}
      {error && <p className="error-box guest-report-status">{error}</p>}

      {data && (
        <main className="guest-layout">
          <aside className="guest-sticky">
            <div className="guest-sticky-top">
              <div>
                <p className="hero-kicker">SCORES</p>
                <p className="guest-meta">
                  {data.audit.requester_name}
                  {data.audit.completed_at ? ` · ${new Date(data.audit.completed_at).toLocaleDateString()}` : ""}
                </p>
              </div>
              <ScoreRing value={overall} tone={toneOf(overall)} />
            </div>
            <h1>{data.audit.hostname}</h1>

            <div className="guest-device-switch" role="tablist">
              <button type="button" className={device === "mobile" ? "on" : ""} onClick={() => setDevice("mobile")}>Mobile</button>
              <button type="button" className={device === "desktop" ? "on" : ""} onClick={() => setDevice("desktop")}>Desktop</button>
            </div>

            <div className="guest-score-row">
              {METRICS.map(([key, label]) => {
                const value = scores?.[key];
                return (
                  <button
                    type="button"
                    key={key}
                    className={`guest-score ${toneOf(value)} ${focus === key ? "on" : ""}`}
                    onClick={() => setFocus(key)}
                  >
                    <strong>{value == null ? "—" : value}</strong>
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="guest-bars" aria-label={`${device} score chart`}>
              {METRICS.map(([key, label]) => {
                const value = scores?.[key];
                return (
                  <button
                    type="button"
                    key={`${device}-${key}`}
                    className={`guest-bar ${focus === key ? "on" : ""}`}
                    onClick={() => setFocus(key)}
                  >
                    <span>{label}</span>
                    <i><b className={toneOf(value)} style={{ width: `${value == null ? 0 : value}%` }} /></i>
                    <em>{value == null ? "—" : value}</em>
                  </button>
                );
              })}
            </div>

            <div className={`guest-focus ${toneOf(focusValue)}`}>
              <strong>{focusLabel}</strong>
              <p>
                {focusValue == null
                  ? `No ${device} score was stored for this category.`
                  : `${focusValue} on ${device}.`}
                {delta == null ? "" : delta === 0 ? " Same as the other device." : ` ${Math.abs(delta)} ${delta > 0 ? "higher" : "lower"} than ${device === "mobile" ? "desktop" : "mobile"}.`}
              </p>
            </div>

            <div className="guest-cta">
              <h2>Full dashboard</h2>
              <p>Register to keep this report and open every page.</p>
              <Link to={`/register?report_token=${token}`} className="btn primary">Register for the full dashboard</Link>
              <button type="button" className="btn ghost guest-copy" onClick={copyLink}>
                <Copy size={14} />
                {copied ? "Link copied" : "Copy report link"}
              </button>
            </div>
          </aside>

          <div className="guest-detail">
            <section className="guest-panel">
              <h2>What to look at first</h2>
              {data.issues?.length ? (
                <ul className="guest-points">
                  {data.issues.map((issue) => {
                    const open = openIssue === issue.title;
                    return (
                      <li key={issue.title}>
                        <button type="button" className={open ? "open" : ""} onClick={() => setOpenIssue(open ? "" : issue.title)}>
                          {issue.title}
                        </button>
                        {open && issue.description && <p>{plainText(issue.description)}</p>}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p>No priority issues were stored for this run.</p>
              )}
            </section>

            <section className="guest-panel">
              <div className="guest-panel-head">
                <h2>Pages included</h2>
                <span>{pages.length}</span>
              </div>
              <label className="guest-search">
                <Search size={14} />
                <input
                  value={pageQuery}
                  onChange={(e) => setPageQuery(e.target.value)}
                  placeholder="Find a path"
                />
              </label>
              <div className="guest-filters">
                {statuses.map((status) => (
                  <button
                    type="button"
                    key={status}
                    className={pageFilter === status ? "on" : ""}
                    onClick={() => setPageFilter(status)}
                  >
                    {status}
                  </button>
                ))}
              </div>
              <ul className="guest-pages">
                {pages.map((page) => (
                  <li key={page.id}>
                    <span>{pageLabel(page)}</span>
                    <small>{page.crawl_status}</small>
                  </li>
                ))}
                {!pages.length && <li className="guest-empty">No pages match that filter.</li>}
              </ul>
            </section>
          </div>
        </main>
      )}
    </div>
  );
}
