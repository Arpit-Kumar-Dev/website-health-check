import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, Users, Rss, ShieldCheck, ArrowRight, Server, Globe2 } from "lucide-react";
import AppShell from "../components/AppShell";
import Topbar from "../components/Topbar";
import StatusBadge from "../components/StatusBadge";
import { api, getErrorMessage } from "../api/client";
import { formatDate, hostnameFromUrl } from "../utils/format";

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/api/admin/dashboard/stats").then((r) => setStats(r.data)).catch((e) => setError(getErrorMessage(e)));
  }, []);

  const trend = stats?.auditTrend || [];
  const max = Math.max(1, ...trend.map((x) => x.count));
  const active =
    (stats?.auditsByStatus?.collecting || 0) +
    (stats?.auditsByStatus?.queued || 0) +
    (stats?.auditsByStatus?.processing || 0) +
    (stats?.auditsByStatus?.validating || 0);

  const areaPath = useMemo(() => buildAreaPath(trend, max), [trend, max]);
  const linePath = useMemo(() => buildLinePath(trend, max), [trend, max]);

  return (
    <AppShell admin>
      <Topbar
        title="Admin Overview"
        subtitle="Monitor users, audits, crawl load and content from one control center."
        action={<Link className="btn primary small" to="/admin/audits">Audit Explorer <ArrowRight size={14} /></Link>}
      />
      <div className="content-wrap">
        {error && <div className="error-box">{error}</div>}

        <div className="metric-grid four">
          <Stat icon={Activity} label="Total audits" value={stats?.totalAudits} />
          <Stat icon={Users} label="Registered users" value={stats?.registeredUsers} />
          <Stat icon={Globe2} label="Non-registered" value={stats?.unregisteredUsers} />
          <Stat icon={Rss} label="Published posts" value={stats?.blogsByStatus?.published || 0} />
        </div>

        <div className="admin-grid glass-grid">
          <section className="panel glass-panel large">
            <div className="panel-head">
              <div>
                <h3>Audit activity</h3>
                <p>Last 12 months</p>
              </div>
              <div className="admin-health"><Server size={14} /> Monthly volume</div>
            </div>
            <div className="month-chart">
              <svg viewBox="0 0 480 180" className="month-chart-svg" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="auditFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(255,45,75,.45)" />
                    <stop offset="100%" stopColor="rgba(255,45,75,0)" />
                  </linearGradient>
                </defs>
                {[0.25, 0.5, 0.75].map((g) => (
                  <line key={g} x1="0" x2="480" y1={180 * g} y2={180 * g} className="month-grid-line" />
                ))}
                <path d={areaPath} fill="url(#auditFill)" />
                <path d={linePath} className="month-line" />
                {trend.map((point, i) => {
                  const x = trend.length <= 1 ? 240 : (i / (trend.length - 1)) * 480;
                  const y = 180 - (point.count / max) * 150 - 12;
                  return <circle key={point.month} cx={x} cy={y} r="4.5" className="month-dot" />;
                })}
              </svg>
              <div className="month-chart-labels">
                {trend.map((point) => {
                  const [y, m] = String(point.month).split("-");
                  return (
                    <div key={point.month} className="month-label">
                      <strong>{point.count}</strong>
                      <span>{MONTH_LABELS[Number(m) - 1] || m}</span>
                      <small>{y}</small>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="panel glass-panel">
            <div className="panel-head"><div><h3>Audit status</h3><p>Lifecycle distribution</p></div></div>
            <div className="status-stack">
              {Object.entries(stats?.auditsByStatus || {}).map(([s, v]) => (
                <div key={s}>
                  <div><span>{s}</span><strong>{v}</strong></div>
                  <div className="status-progress">
                    <span
                      className={s === "complete" ? "good" : s === "failed" ? "bad" : "warn"}
                      style={{ width: `${stats.totalAudits ? Math.round((v / stats.totalAudits) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
              {!Object.keys(stats?.auditsByStatus || {}).length && <div className="empty-box">No audit status data yet.</div>}
            </div>
            <div className="glass-chip-row">
              <span className="glass-chip">Active {active}</span>
              <span className="glass-chip">7d {(stats?.auditsLast7Days ?? 0)}</span>
            </div>
          </section>
        </div>

        <div className="section-grid two-col admin-lower">
          <section className="panel glass-panel">
            <div className="panel-head"><div><h3>Platform score baseline</h3><p>Average across stored Lighthouse runs.</p></div></div>
            <div className="metric-grid four compact">
              {[
                ["Performance", stats?.averageScores?.performance],
                ["SEO", stats?.averageScores?.seo],
                ["Accessibility", stats?.averageScores?.accessibility],
                ["Best practices", stats?.averageScores?.bestPractices],
              ].map(([l, v]) => (
                <div className="metric-card glass-metric" key={l}><span>{l}</span><strong>{v ?? "—"}</strong></div>
              ))}
            </div>
          </section>

          <section className="panel glass-panel recent-audits-panel">
            <div className="panel-head">
              <div><h3>Recent audits</h3><p>Newest activity</p></div>
              <Link to="/admin/audits" className="panel-link">View all <ArrowRight size={13} /></Link>
            </div>
            <div className="recent-audit-list">
              {(stats?.recentAudits || []).map((a) => (
                <Link to={`/admin/audits/${a.id}`} className="recent-audit-card" key={a.id}>
                  <div className="recent-audit-main">
                    <strong title={a.target_url}>{hostnameFromUrl(a.target_url) || a.target_url}</strong>
                    <small>{a.requester_email}</small>
                  </div>
                  <div className="recent-audit-meta">
                    <StatusBadge status={a.status} />
                    <span className="recent-audit-pct">{a.progress_percent ?? 0}%</span>
                    <span className="muted recent-audit-date">{formatDate(a.created_at)}</span>
                  </div>
                </Link>
              ))}
              {!stats?.recentAudits?.length && <div className="empty-box">No recent audits.</div>}
            </div>
          </section>
        </div>

        <div className="admin-callout glass-panel">
          <ShieldCheck size={19} />
          <div>
            <strong>Admin safety</strong>
            <p>Role access is re-checked in PostgreSQL on every admin request, so demoted or deleted admins lose access immediately.</p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="metric-card glass-metric">
      <div className="metric-card-top"><span>{label}</span><Icon size={15} /></div>
      <div className="metric-value-row"><strong>{value ?? "—"}</strong></div>
    </div>
  );
}

function buildLinePath(trend, max) {
  if (!trend.length) return "";
  return trend
    .map((point, i) => {
      const x = trend.length <= 1 ? 240 : (i / (trend.length - 1)) * 480;
      const y = 180 - (point.count / max) * 150 - 12;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function buildAreaPath(trend, max) {
  const line = buildLinePath(trend, max);
  if (!line) return "";
  const lastX = trend.length <= 1 ? 240 : 480;
  return `${line} L${lastX} 180 L0 180 Z`;
}
