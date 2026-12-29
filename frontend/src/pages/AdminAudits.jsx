import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, Search, SlidersHorizontal } from "lucide-react";
import AppShell from "../components/AppShell";
import Topbar from "../components/Topbar";
import StatusBadge from "../components/StatusBadge";
import ScoreBadge from "../components/ScoreBadge";
import { api, getErrorMessage } from "../api/client";
import { formatDate } from "../utils/format";

export default function AdminAudits() {
  const [audits, setAudits] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  async function load(nextPage = page) {
    try {
      const p = new URLSearchParams({ limit: "10", page: String(nextPage) });
      if (q) p.set("search", q);
      if (status) p.set("status", status);
      if (type) p.set("type", type);
      const r = await api.get(`/api/admin/audits?${p}`);
      setAudits(r.data.audits || []);
      setPagination(r.data.pagination || { page: nextPage, totalPages: 1, total: 0 });
      setPage(nextPage);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  useEffect(() => { load(1); }, [status, type]);

  return (
    <AppShell admin>
      <Topbar title="Audit Explorer" subtitle="Inspect every audit and stored Lighthouse result." />
      <div className="content-wrap">
        <div className="toolbar complex">
          <div className="search-box">
            <Search size={16} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load(1)}
              placeholder="Search URL, email or name…"
            />
          </div>
          <div className="filter-wrap">
            <SlidersHorizontal size={15} />
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Any status</option>
              {["queued", "collecting", "processing", "validating", "complete", "failed"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Any user</option>
              <option value="registered">Registered</option>
              <option value="guest">Guest</option>
            </select>
            <button type="button" className="btn ghost small" onClick={() => load(1)}>Refresh</button>
          </div>
        </div>
        {error && <div className="error-box">{error}</div>}
        <motion.div className="table-card" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="data-table audit-head">
            <span>Website</span><span>User</span><span>Status</span><span>Performance</span><span>Created</span><span />
          </div>
          {audits.map((a) => {
            const d = a.lighthouseRuns?.find((r) => r.device_preset === "desktop") || a.lighthouseRuns?.[0];
            return (
              <div className="data-table audit-row" key={a.id}>
                <div><strong>{a.target_url}</strong><small>{a.hostname}</small></div>
                <div><strong>{a.user?.username || "Guest"}</strong><small>{a.user?.email || a.requester_email}</small></div>
                <StatusBadge status={a.status} />
                <ScoreBadge value={d?.performance_score} />
                <span className="muted">{formatDate(a.created_at)}</span>
                <Link className="table-action" to={`/admin/audits/${a.id}`}><ArrowRight size={15} /></Link>
              </div>
            );
          })}
          {!audits.length && <div className="empty-box">No audits match the current filters.</div>}
        </motion.div>
        <div className="pager">
          <button type="button" className="btn ghost small" disabled={page <= 1} onClick={() => load(page - 1)}>Previous</button>
          <span>Page {pagination.page || page} of {pagination.totalPages || 1} · {pagination.total ?? audits.length} total</span>
          <button
            type="button"
            className="btn ghost small"
            disabled={(pagination.page || page) >= (pagination.totalPages || 1)}
            onClick={() => load(page + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </AppShell>
  );
}
