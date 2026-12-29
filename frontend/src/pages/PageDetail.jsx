import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Monitor, Smartphone, AlertTriangle, ExternalLink } from "lucide-react";
import AppShell from "../components/AppShell";
import PublicShell from "../components/PublicShell";
import Topbar from "../components/Topbar";
import ScoreBadge from "../components/ScoreBadge";
import { api, auditUrl, getErrorMessage } from "../api/client";
import { formatDate, formatMs, scorePct } from "../utils/format";
import { useAuth } from "../context/AuthContext";

export default function PageDetail() {
  const { id, pageId } = useParams();
  const { user } = useAuth();
  const [page, setPage] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(auditUrl(`/api/audits/${id}/pages/${pageId}`, id))
      .then((r) => setPage(r.data))
      .catch((e) => setError(getErrorMessage(e)));
  }, [id, pageId]);

  const mobile = page?.lighthouseRuns?.find((r) => r.device_preset === "mobile");
  const desktop = page?.lighthouseRuns?.find((r) => r.device_preset === "desktop");
  const Shell = user ? AppShell : PublicShell;

  return (
    <Shell>
      {user && <Topbar title="Page Report" subtitle={page?.path || "Loading…"} />}
      <div className="content-wrap">
        <Link to={`/results/${id}?tab=pages`} className="back-link"><ArrowLeft size={14} /> Back to Pages</Link>
        {error ? (
          <div className="error-box">{error}</div>
        ) : (
          <>
            <div className="page-detail-head">
              <div>
                <div className="eyebrow">CRAWLED PAGE</div>
                <h2>{page?.path}</h2>
                <p>{page?.title || page?.url}</p>
              </div>
              <a className="btn ghost" href={page?.url} target="_blank" rel="noreferrer">Open page <ExternalLink size={14} /></a>
            </div>
            <div className="metric-grid two">
              <div className="metric-card">
                <div className="metric-card-top"><span>Mobile</span><Smartphone size={15} /></div>
                <div className="page-score-line">
                  <ScoreBadge value={mobile?.performance_score} size="lg" />
                  <div>
                    <strong>Performance</strong>
                    <span>SEO {scorePct(mobile?.seo_score) ?? "—"} · Accessibility {scorePct(mobile?.accessibility_score) ?? "—"}</span>
                  </div>
                </div>
              </div>
              <div className="metric-card">
                <div className="metric-card-top"><span>Desktop</span><Monitor size={15} /></div>
                <div className="page-score-line">
                  <ScoreBadge value={desktop?.performance_score} size="lg" />
                  <div>
                    <strong>Performance</strong>
                    <span>SEO {scorePct(desktop?.seo_score) ?? "—"} · Accessibility {scorePct(desktop?.accessibility_score) ?? "—"}</span>
                  </div>
                </div>
              </div>
            </div>
            <section className="panel">
              <div className="panel-head"><div><h3>Core metrics</h3><p>Page-specific Lighthouse measurements.</p></div></div>
              <div className="metric-grid four compact">
                {[
                  ["FCP", mobile?.fcp_ms || desktop?.fcp_ms],
                  ["LCP", mobile?.lcp_ms || desktop?.lcp_ms],
                  ["TBT", mobile?.tbt_ms || desktop?.tbt_ms],
                  ["CLS", mobile?.cls || desktop?.cls],
                ].map(([l, v]) => (
                  <div className="metric-card" key={l}>
                    <span>{l}</span>
                    <strong>{l === "CLS" ? (v == null ? "—" : Number(v).toFixed(2)) : formatMs(v)}</strong>
                  </div>
                ))}
              </div>
            </section>
            <section className="panel">
              <div className="panel-head"><div><h3>Page metadata</h3><p>Crawl state captured by Website Health Check.</p></div></div>
              <div className="metric-list two">
                <div><span>HTTP status</span><strong>{page?.http_status ?? "—"}</strong></div>
                <div><span>Crawl status</span><strong>{page?.crawl_status}</strong></div>
                <div><span>Canonical</span><strong>{page?.canonical_url || "Not found"}</strong></div>
                <div><span>Page discovered</span><strong>{formatDate(page?.discovered_at, true)}</strong></div>
              </div>
            </section>
            {page?.crawl_status === "failed" && (
              <div className="error-card">
                <AlertTriangle size={18} />
                <div><strong>Crawl failed</strong><p>{page.error_message}</p></div>
              </div>
            )}
          </>
        )}
      </div>
    </Shell>
  );
}
