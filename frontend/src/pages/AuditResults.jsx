import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Download, ExternalLink, Monitor, Smartphone,
  CheckCircle2, AlertTriangle, Zap, Search, ShieldCheck, Layers3, Sparkles,
} from "lucide-react";
import AppShell from "../components/AppShell";
import PublicShell from "../components/PublicShell";
import ScoreCard from "../components/ScoreCard";
import DonutScore from "../components/DonutScore";
import ScoreBadge from "../components/ScoreBadge";
import { api, auditUrl, getErrorMessage, reportTokenFor } from "../api/client";
import { formatBytes, formatDate, formatMs, scorePct, scoreTone } from "../utils/format";
import { useAuth } from "../context/AuthContext";

const tabs = [
  ["overview", "Overview"],
  ["performance", "Performance"],
  ["seo", "SEO"],
  ["accessibility", "Accessibility"],
  ["best-practices", "Best Practices"],
  ["pages", "Pages"],
  ["insights", "Insights"],
];

function avgScore(runs, key) {
  const vals = runs.map((r) => Number(r[key])).filter(Number.isFinite);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function plainText(value) {
  return String(value || "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").trim();
}

function groupChecks(issues) {
  const map = new Map();
  for (const issue of issues) {
    const key = `${issue.category}|${issue.lh_audit_id || issue.title}`;
    if (!map.has(key)) {
      map.set(key, {
        id: key,
        title: issue.title || issue.lh_audit_id,
        description: plainText(issue.description),
        category: issue.category,
        pages: [],
      });
    }
    const row = map.get(key);
    const path = issue.path || "/";
    if (!row.display_value && issue.display_value) row.display_value = issue.display_value;
    let page = row.pages.find((item) => item.path === path);
    if (!page) {
      page = { path, mobile: false, desktop: false };
      row.pages.push(page);
    }
    if (issue.device_preset === "desktop") page.desktop = true;
    else page.mobile = true;
  }
  return [...map.values()].sort((a, b) => b.pages.length - a.pages.length);
}

function runFor(page, device) {
  return page.lighthouseRuns?.find((run) => run.device_preset === device);
}

export default function AuditResults() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const tab = new URLSearchParams(location.search).get("tab") || "overview";
  const [audit, setAudit] = useState(null);
  const [issues, setIssues] = useState([]);
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const token = reportTokenFor(id);

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.get(auditUrl(`/api/audits/${id}`, id)),
      api.get(auditUrl(`/api/audits/${id}/issues`, id)),
      api.get(auditUrl(`/api/audits/${id}/pages?limit=100`, id)),
    ])
      .then(([a, b, c]) => {
        if (!alive) return;
        setAudit(a.data);
        setIssues(b.data.issues || []);
        setPages(c.data.pages || []);
      })
      .catch((e) => {
        if (alive) setError(getErrorMessage(e, "Unable to load report"));
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [id]);

  const runs = audit?.lighthouseRuns || [];
  const mobileRuns = runs.filter((r) => r.device_preset === "mobile");
  const desktopRuns = runs.filter((r) => r.device_preset === "desktop");
  const mobile = mobileRuns[0] || null;
  const desktop = desktopRuns[0] || null;

  const scoreByCat = (cat) => avgScore(runs, `${cat}_score`);
  const overall = useMemo(() => {
    const v = ["performance", "accessibility", "best_practices", "seo"].map((k) => scoreByCat(k)).filter((x) => x != null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  }, [runs]);

  const Shell = user ? AppShell : PublicShell;

  if (loading) {
    return (
      <Shell>
        {user && <div className="content-wrap"><div className="loading-surface"><div className="spinner" /></div></div>}
        {!user && <div className="loading-surface"><div className="spinner" /></div>}
      </Shell>
    );
  }

  if (error) {
    return (
      <Shell>
        <div className="content-wrap">
          <div className="error-card">
            <AlertTriangle size={19} />
            <div><strong>Unable to load report</strong><p>{error}</p></div>
            <Link className="btn ghost" to={user ? "/history" : "/"}>{user ? "Back to reports" : "Back home"}</Link>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="print-sheet">
        <div className="print-brand" aria-hidden="true">
          <strong>Website Health Check</strong>
          <span>Website audit report</span>
        </div>
        <div className="print-watermark" aria-hidden="true" />
      <div className="report-header">
        <div>
          <Link to={user ? "/history" : "/"} className="back-link">
            <ArrowLeft size={14} /> {user ? "Reports" : "Home"}
          </Link>
          <div className="eyebrow">AUDIT REPORT</div>
          <h1>{audit.target_url}</h1>
          <p>
            Audited {formatDate(audit.completed_at || audit.created_at, true)} ·{" "}
            {audit.pages?.length || pages.length} pages discovered
            {audit.status ? ` · ${audit.status}` : ""}
          </p>
        </div>
        <div className="report-actions">
          <button className="btn ghost" onClick={() => window.print()}><Download size={15} /> Download PDF</button>
          <a className="btn primary" href={audit.final_url || audit.target_url} target="_blank" rel="noreferrer">
            Open site <ExternalLink size={15} />
          </a>
        </div>
      </div>

      <div className="report-tabs">
        {tabs.map(([k, label]) => (
          <button key={k} className={tab === k ? "active" : ""} onClick={() => navigate(`/results/${id}?tab=${k}`)}>
            {label}
          </button>
        ))}
      </div>

      <div className="content-wrap report-content">
        {tab === "overview" && (
          <Overview
            audit={audit}
            overall={overall}
            mobile={mobile}
            desktop={desktop}
            performance={scoreByCat("performance")}
            seo={scoreByCat("seo")}
            accessibility={scoreByCat("accessibility")}
            bestPractices={scoreByCat("best_practices")}
            pages={pages.length || audit.pages?.length || 0}
            issues={issues}
          />
        )}
        {tab === "performance" && (
          <CategoryTab title="Performance" icon={Zap} score={scoreByCat("performance")} runs={runs} metrics={["fcp_ms", "lcp_ms", "tbt_ms", "cls", "total_byte_weight", "total_requests"]} pages={pages} />
        )}
        {tab === "seo" && (
          <CategoryTab title="SEO" icon={Search} score={scoreByCat("seo")} runs={runs} metrics={[]} pages={pages} issues={issues.filter((i) => i.category === "seo")} />
        )}
        {tab === "accessibility" && (
          <CategoryTab title="Accessibility" icon={ShieldCheck} score={scoreByCat("accessibility")} runs={runs} metrics={[]} pages={pages} issues={issues.filter((i) => i.category === "accessibility")} />
        )}
        {tab === "best-practices" && (
          <CategoryTab title="Best Practices" icon={Layers3} score={scoreByCat("best_practices")} runs={runs} metrics={[]} pages={pages} issues={issues.filter((i) => i.category === "best-practices")} />
        )}
        {tab === "pages" && <PagesTab pages={pages.length ? pages : (audit.pages || [])} id={id} issues={issues} />}
        {tab === "insights" && <Insights issues={issues} pages={pages.length ? pages : (audit.pages || [])} overall={overall} />}
      </div>

      <PrintDossier audit={audit} pages={pages.length ? pages : (audit.pages || [])} issues={issues} />

      {token && !user && (
        <div className="report-share-note">
          <CheckCircle2 size={15} /> Guest report access is stored in this browser.{" "}
          <Link to="/register">Create an account</Link> to keep audits in your dashboard.
        </div>
      )}
      </div>
    </Shell>
  );
}

function Overview({ overall, mobile, desktop, performance, seo, accessibility, bestPractices, pages, issues }) {
  return (
    <>
      <div className="metric-grid four">
        <ScoreCard label="Performance" value={performance} />
        <ScoreCard label="SEO" value={seo} />
        <ScoreCard label="Accessibility" value={accessibility} />
        <ScoreCard label="Best Practices" value={bestPractices} />
      </div>
      <div className="result-grid two-col">
        <section className="panel score-overview">
          <div className="panel-head">
            <div>
              <h3>Overall Score</h3>
              <p>Average of category scores across stored Lighthouse runs.</p>
            </div>
          </div>
          <div className="score-overview-body">
            <DonutScore
              value={overall}
              label="out of 100"
              size={165}
              segments={[
                { key: "performance", label: "Performance", value: performance, color: "#27d67c" },
                { key: "seo", label: "SEO", value: seo, color: "#5ca8ff" },
                { key: "accessibility", label: "Accessibility", value: accessibility, color: "#f7b928" },
                { key: "best_practices", label: "Best Practices", value: bestPractices, color: "#ff2d4b" },
              ]}
            />
            <div>
              <strong className="big-score">{scorePct(overall) ?? "—"}</strong>
              <div className={`score-caption ${scoreTone(overall)}`}>
                {scorePct(overall) >= 90 ? "Excellent" : scorePct(overall) >= 75 ? "Good" : "Needs improvement"}
              </div>
              <p>Hover the donut segments to see which color maps to Performance, SEO, Accessibility, and Best Practices.</p>
              <div className="mini-stat-grid">
                <div><span>Pages</span><strong>{pages}</strong></div>
                <div><span>Issues</span><strong>{issues.length}</strong></div>
                <div><span>Devices</span><strong>{[mobile, desktop].filter(Boolean).length}</strong></div>
              </div>
            </div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <div><h3>Key Metrics</h3><p>Primary Web Vitals from stored runs.</p></div>
          </div>
          <div className="metric-list">
            {[
              ["First Contentful Paint", mobile?.fcp_ms ?? desktop?.fcp_ms],
              ["Largest Contentful Paint", mobile?.lcp_ms ?? desktop?.lcp_ms],
              ["Total Blocking Time", mobile?.tbt_ms ?? desktop?.tbt_ms],
              ["Cumulative Layout Shift", mobile?.cls ?? desktop?.cls],
            ].map(([l, v]) => (
              <div key={l}>
                <span>{l}</span>
                <strong>{l.includes("Shift") ? (v == null ? "—" : Number(v).toFixed(2)) : formatMs(v)}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="notice-box success"><span>●</span> This audit is based on local Lighthouse measurements across every crawlable page found during the run.</div>
      <section className="panel">
        <div className="panel-head"><div><h3>Device comparison</h3><p>Quick view of mobile vs desktop runs.</p></div></div>
        <div className="device-compare">
          {[["Mobile", Smartphone, mobile], ["Desktop", Monitor, desktop]].map(([label, Icon, run]) => (
            <div className="device-card" key={label}>
              <div className="device-icon"><Icon size={18} /></div>
              <div><strong>{label}</strong><span>{run ? "Lighthouse completed" : "No run selected"}</span></div>
              <ScoreBadge value={run?.performance_score} />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function CategoryTab({ title, icon: Icon, score, runs, metrics, issues = [] }) {
  const [device, setDevice] = useState("mobile");
  const [open, setOpen] = useState("");
  const checks = groupChecks(issues).map((check) => ({
    ...check,
    pages: check.pages.filter((page) => (device === "both" ? page.mobile || page.desktop : page[device])),
  })).filter((check) => check.pages.length);

  return (
    <>
      <div className="category-hero">
        <div className="category-icon"><Icon size={22} /></div>
        <div>
          <div className="eyebrow">CATEGORY SCORE</div>
          <h2>{title}</h2>
          <p>
            {scorePct(score) ?? "—"} / 100 ·{" "}
            {scoreTone(score) === "good" ? "Strong baseline" : scoreTone(score) === "warn" ? "Room for improvement" : "Needs attention"}
          </p>
        </div>
        <DonutScore value={score} size={112} />
      </div>
      {metrics.length > 0 && (
        <section className="panel">
          <div className="panel-head"><div><h3>Core metrics</h3><p>Mobile and desktop, kept apart.</p></div></div>
          <div className="metric-grid four compact">
            {metrics.map((metric) => {
              const mobile = runs.find((run) => run.device_preset === "mobile")?.[metric];
              const desktop = runs.find((run) => run.device_preset === "desktop")?.[metric];
              const show = (value) => (
                metric === "cls"
                  ? (value == null ? "—" : Number(value).toFixed(2))
                  : metric.includes("bytes") || metric.includes("weight")
                    ? formatBytes(value)
                    : metric.includes("requests")
                      ? value ?? "—"
                      : formatMs(value)
              );
              return (
                <div className="metric-card" key={metric}>
                  <span>{metric.replaceAll("_", " ")}</span>
                  <strong>{show(device === "desktop" ? desktop : mobile)}</strong>
                  <small>{device === "desktop" ? "Desktop" : "Mobile"}</small>
                </div>
              );
            })}
          </div>
        </section>
      )}
      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Checks</h3>
            <p>{checks.length ? `${checks.length} unique checks. Each one is listed once, with the pages it affects.` : "No failed checks in this category."}</p>
          </div>
          <div className="guest-device-switch report-device">
            {["mobile", "desktop"].map((name) => (
              <button key={name} type="button" className={device === name ? "on" : ""} onClick={() => setDevice(name)}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="check-stack">
          {checks.map((check) => (
            <article key={check.id} className={open === check.id ? "check-card open" : "check-card"}>
              <button type="button" onClick={() => setOpen(open === check.id ? "" : check.id)}>
                <strong>{check.title}</strong>
                <span>{check.pages.length} page{check.pages.length === 1 ? "" : "s"}</span>
              </button>
              {open === check.id && (
                <div>
                  {check.description && <p>{check.description}</p>}
                  <ul>
                    {check.pages.map((page) => (
                      <li key={page.path}>{page.path}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))}
          {!checks.length && <div className="empty-box">Nothing failed for this device in {title}.</div>}
        </div>
      </section>
    </>
  );
}

function PagesTab({ pages, id, issues }) {
  const [q, setQ] = useState("");
  const [device, setDevice] = useState("mobile");
  const [open, setOpen] = useState("");
  const filtered = pages.filter((page) => `${page.path} ${page.title || ""} ${page.url}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <section className="panel">
      <div className="panel-head">
        <div><h3>Pages discovered</h3><p>{pages.length} crawled pages. Open one to see its own scores and checks.</p></div>
        <div className="guest-device-switch report-device">
          {["mobile", "desktop"].map((name) => (
            <button key={name} type="button" className={device === name ? "on" : ""} onClick={() => setDevice(name)}>{name}</button>
          ))}
        </div>
      </div>
      <div className="search-box compact page-search">
        <Search size={15} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter pages…" />
      </div>
      <div className="page-board">
        {filtered.map((page) => {
          const run = runFor(page, device);
          const expanded = open === page.id;
          const checks = groupChecks(issues.filter((issue) => (issue.path || "/") === (page.path || "/") && issue.device_preset === device));
          const cats = ["performance", "seo", "accessibility", "best-practices"];
          return (
            <article key={page.id} className={expanded ? "page-board-card open" : "page-board-card"}>
              <button type="button" onClick={() => setOpen(expanded ? "" : page.id)}>
                <strong>{page.path || "/"}</strong>
                <small>{page.title || page.url}</small>
                <div>
                  {cats.map((cat) => (
                    <span key={cat}>
                      <em>{cat === "best-practices" ? "Best practices" : cat}</em>
                      <b>{scorePct(run?.[cat === "best-practices" ? "best_practices_score" : `${cat}_score`]) ?? "—"}</b>
                    </span>
                  ))}
                </div>
              </button>
              {expanded && (
                <div className="page-board-detail">
                  {["performance", "accessibility", "seo", "best-practices"].map((cat) => {
                    const rows = checks.filter((check) => check.category === cat).slice(0, 4);
                    if (!rows.length) return null;
                    return (
                      <div key={cat}>
                        <h4>{cat}</h4>
                        <ul>{rows.map((row) => <li key={row.id}>{row.title}</li>)}</ul>
                      </div>
                    );
                  })}
                  {!checks.length && <p>No failed checks stored for this page on {device}.</p>}
                  <Link to={`/results/${id}/pages/${page.id}`}>Open the full page report <ArrowRight size={14} /></Link>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {!filtered.length && <div className="empty-box">No pages match this filter.</div>}
    </section>
  );
}

function Insights({ issues, pages, overall }) {
  const labels = {
    performance: "Performance",
    accessibility: "Accessibility",
    seo: "SEO",
    "best-practices": "Best practices",
  };
  const groups = groupChecks(issues);
  const byCat = Object.keys(labels).map((cat) => ({
    cat,
    checks: groups.filter((check) => check.category === cat),
  }));
  const [active, setActive] = useState(byCat.find((item) => item.checks.length)?.cat || "performance");
  const selected = byCat.find((item) => item.cat === active) || byCat[0];
  const slow = pages
    .map((page) => ({ page, score: scorePct(runFor(page, "mobile")?.performance_score) }))
    .filter((row) => row.score != null)
    .sort((a, b) => a.score - b.score)
    .slice(0, 5);

  return (
    <>
      <div className="category-hero insight-hero">
        <div className="category-icon"><Sparkles size={22} /></div>
        <div>
          <div className="eyebrow">ACTIONABLE INSIGHTS</div>
          <h2>Where the audit should go next</h2>
          <p>Pick a category. Each check is listed once, with the pages it touches.</p>
        </div>
      </div>
      <div className="insight-grid">
        {byCat.map(({ cat, checks }) => (
          <button
            type="button"
            key={cat}
            className={`insight-cat ${cat} ${active === cat ? "on" : ""}`}
            onClick={() => setActive(cat)}
          >
            <h3>{labels[cat]}</h3>
            <strong>{checks.length}</strong>
            <span>unique checks</span>
          </button>
        ))}
      </div>
      <section className={`insight-detail ${selected.cat}`}>
        <div>
          <h3>{labels[selected.cat]}</h3>
          <p>{selected.checks.length ? "Open the pages named here first. The same failure is not repeated for each device." : "No failed checks were stored in this category."}</p>
        </div>
        <ul>
          {selected.checks.slice(0, 8).map((check) => (
            <li key={check.id}>
              <strong>{check.title}</strong>
              <span>{check.pages.length} page{check.pages.length === 1 ? "" : "s"} · {check.pages.slice(0, 3).map((page) => page.path).join(", ")}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel insight-pages">
        <div className="panel-head">
          <div>
            <h3>Pages to open first</h3>
            <p>{(scorePct(overall) ?? 0) < 75 ? "The site average is under 75. Start with the slowest mobile pages." : "Lowest mobile performance among the crawled pages."}</p>
          </div>
        </div>
        <div className="slow-list">
          {slow.map(({ page, score }, index) => (
            <div key={page.id}>
              <em>{index + 1}</em>
              <div>
                <strong>{page.path || "/"}</strong>
                <i><b style={{ width: `${score}%` }} /></i>
              </div>
              <span>{score}</span>
            </div>
          ))}
          {!slow.length && <div className="empty-box">Page scores are not stored yet.</div>}
        </div>
      </section>
    </>
  );
}

function PrintDonut({ value, label }) {
  const score = scorePct(value);
  const radius = 28;
  const length = 2 * Math.PI * radius;
  const offset = length * (1 - (score || 0) / 100);
  const color = score == null ? "#314856" : score >= 90 ? "#3dd68c" : score >= 50 ? "#f5c14a" : "#ff5b73";
  return (
    <div className="pdf-donut">
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r={radius} fill="none" stroke="#1a2b33" strokeWidth="7" />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={offset}
          transform="rotate(-90 40 40)"
        />
      </svg>
      <strong>{score ?? "—"}</strong>
      <span>{label}</span>
    </div>
  );
}

function meanScore(pages, device, key) {
  const values = pages.map((page) => scorePct(runFor(page, device)?.[key])).filter((value) => value != null);
  if (!values.length) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function PrintDossier({ audit, pages, issues }) {
  const groups = groupChecks(issues);
  const categories = [
    ["Performance", "performance_score"],
    ["Accessibility", "accessibility_score"],
    ["Best practices", "best_practices_score"],
    ["SEO", "seo_score"],
  ];
  return (
    <article className="print-dossier">
      <header className="print-flow">
        <strong>Website Health Check</strong>
        <span>Website audits simplified</span>
      </header>
      <div className="print-mark" aria-hidden="true" />

      <section className="print-cover">
        <h1>{audit.hostname || audit.target_url}</h1>
        <p className="print-lead">{formatDate(audit.completed_at || audit.created_at, true)} · {pages.length} pages</p>
        <h2>Mobile</h2>
        <div className="pdf-donuts">
          {categories.map(([label, key]) => (
            <PrintDonut key={`m-${key}`} label={label} value={meanScore(pages, "mobile", key)} />
          ))}
        </div>
        <h2>Desktop</h2>
        <div className="pdf-donuts">
          {categories.map(([label, key]) => (
            <PrintDonut key={`d-${key}`} label={label} value={meanScore(pages, "desktop", key)} />
          ))}
        </div>
        <h2>Performance across pages</h2>
        <div className="pdf-bars">
          {pages.map((page) => {
            const mobile = scorePct(runFor(page, "mobile")?.performance_score) || 0;
            const desktop = scorePct(runFor(page, "desktop")?.performance_score) || 0;
            return (
              <div key={page.id}>
                <span>{page.path || "/"}</span>
                <i><b className="mobile" style={{ width: `${mobile}%` }} /></i>
                <i><b className="desktop" style={{ width: `${desktop}%` }} /></i>
                <em>{mobile || "—"} / {desktop || "—"}</em>
              </div>
            );
          })}
        </div>
        <p className="print-legend"><span className="mobile" /> Mobile <span className="desktop" /> Desktop</p>
      </section>

      {pages.map((page) => {
        const mobile = runFor(page, "mobile");
        const desktop = runFor(page, "desktop");
        const path = page.path || "/";
        return (
          <section className="print-page" key={page.id}>
            <p className="pdf-kicker">Page</p>
            <h2>{path}</h2>
            {(page.title || page.url) && <p className="pdf-page-title">{page.title || page.url}</p>}
            <div className="pdf-split">
              <div>
                <h3>Mobile</h3>
                <div className="pdf-donuts compact">
                  {categories.map(([label, key]) => (
                    <PrintDonut key={key} label={label} value={mobile?.[key]} />
                  ))}
                </div>
              </div>
              <div>
                <h3>Desktop</h3>
                <div className="pdf-donuts compact">
                  {categories.map(([label, key]) => (
                    <PrintDonut key={key} label={label} value={desktop?.[key]} />
                  ))}
                </div>
              </div>
            </div>
            <table>
              <thead>
                <tr><th>Vital</th><th>Mobile</th><th>Desktop</th></tr>
              </thead>
              <tbody>
                <tr><td>First Contentful Paint</td><td>{formatMs(mobile?.fcp_ms)}</td><td>{formatMs(desktop?.fcp_ms)}</td></tr>
                <tr><td>Largest Contentful Paint</td><td>{formatMs(mobile?.lcp_ms)}</td><td>{formatMs(desktop?.lcp_ms)}</td></tr>
                <tr><td>Total Blocking Time</td><td>{formatMs(mobile?.tbt_ms)}</td><td>{formatMs(desktop?.tbt_ms)}</td></tr>
                <tr><td>Cumulative Layout Shift</td><td>{mobile?.cls == null ? "—" : Number(mobile.cls).toFixed(2)}</td><td>{desktop?.cls == null ? "—" : Number(desktop.cls).toFixed(2)}</td></tr>
                <tr><td>Page weight</td><td>{formatBytes(mobile?.total_byte_weight)}</td><td>{formatBytes(desktop?.total_byte_weight)}</td></tr>
                <tr><td>Requests</td><td>{mobile?.total_requests ?? "—"}</td><td>{desktop?.total_requests ?? "—"}</td></tr>
              </tbody>
            </table>
          </section>
        );
      })}

      <section className="print-page pdf-checks">
        <p className="pdf-kicker">Checks</p>
        {["performance", "accessibility", "best-practices", "seo"].map((cat) => {
          const seen = new Set();
          const rows = groups.filter((check) => {
            if (check.category !== cat) return false;
            const name = String(check.title || "").trim().toLowerCase();
            if (!name || seen.has(name)) return false;
            seen.add(name);
            return true;
          });
          if (!rows.length) return null;
          const title = cat === "seo" ? "SEO" : cat === "best-practices" ? "Best practices" : cat;
          return (
            <div key={cat}>
              <h3>{title}</h3>
              <ul>
                {rows.map((row) => (
                  <li key={row.id}>
                    <strong>{row.title}</strong>
                    {row.display_value && <span>{row.display_value}</span>}
                    <em>{row.pages.map((item) => item.path).join(", ")}</em>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>
    </article>
  );
}
