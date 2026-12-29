import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search, Globe2 } from "lucide-react";
import AppShell from "../components/AppShell";
import Topbar from "../components/Topbar";
import StatusBadge from "../components/StatusBadge";
import ScoreBadge from "../components/ScoreBadge";
import { api, getErrorMessage } from "../api/client";
import { formatDate, hostnameFromUrl, scorePct } from "../utils/format";

export default function History() {
  const [audits, setAudits] = useState([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/api/audits")
      .then((r) => setAudits(r.data.audits || []))
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  const filtered = useMemo(
    () => audits.filter((a) => `${a.target_url} ${a.hostname}`.toLowerCase().includes(q.toLowerCase())),
    [audits, q]
  );

  return (
    <AppShell>
      <Topbar
        title="Reports"
        subtitle="Your audit history and stored website results."
        action={<Link to="/new-audit" className="btn primary small">+ New Audit</Link>}
      />
      <div className="content-wrap">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input placeholder="Search websites…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="toolbar-meta">{filtered.length} reports</div>
        </div>

        {error && <div className="error-box">{error}</div>}

        <div className="table-card reports-table">
          <div className="reports-head">
            <span>Website</span>
            <span>Status</span>
            <span>Performance</span>
            <span>Created</span>
            <span />
          </div>

          {filtered.map((a) => {
            const run =
              a.lighthouseRuns?.find((r) => r.device_preset === "desktop") ||
              a.lighthouseRuns?.[0];
            const host = a.hostname || hostnameFromUrl(a.target_url);
            return (
              <Link to={`/results/${a.id}`} className="reports-row" key={a.id}>
                <div className="reports-site">
                  <div className="reports-site-icon"><Globe2 size={15} /></div>
                  <div>
                    <strong title={a.target_url}>{host}</strong>
                    <small>{a.target_url}</small>
                  </div>
                </div>
                <div className="reports-cell">
                  <StatusBadge status={a.status} />
                </div>
                <div className="reports-cell">
                  <ScoreBadge value={run?.performance_score} />
                  <span className="reports-score-label">
                    {scorePct(run?.performance_score) == null ? "No score" : "Perf"}
                  </span>
                </div>
                <div className="reports-cell muted">{formatDate(a.created_at)}</div>
                <div className="reports-cell reports-action">
                  <span className="table-action"><ArrowRight size={15} /></span>
                </div>
              </Link>
            );
          })}

          {!filtered.length && <div className="empty-box">No reports match your search.</div>}
        </div>
      </div>
    </AppShell>
  );
}
