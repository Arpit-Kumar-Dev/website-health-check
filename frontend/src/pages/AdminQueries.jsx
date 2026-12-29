import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import AppShell from "../components/AppShell";
import Topbar from "../components/Topbar";
import { api, getErrorMessage } from "../api/client";
import { formatDate } from "../utils/format";

export default function AdminQueries() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ totalPages: 1, total: 0, page: 1 });
  const [error, setError] = useState("");

  async function load(nextPage = 1) {
    setError("");
    try {
      const p = new URLSearchParams({ limit: "10", page: String(nextPage), search: q });
      if (status) p.set("status", status);
      const r = await api.get(`/api/admin/inquiries?${p}`);
      setRows(r.data.inquiries || []);
      setPagination(r.data.pagination || { page: nextPage, totalPages: 1, total: 0 });
      setPage(nextPage);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  useEffect(() => { load(1); }, [status]);

  async function setRowStatus(id, next) {
    try {
      await api.patch(`/api/admin/inquiries/${id}/status`, { status: next });
      await load(page);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  return (
    <AppShell admin>
      <Topbar title="Queries" subtitle="Messages sent from the contact page, including name, email, phone, site, and what they want reviewed." />
      <div className="content-wrap">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load(1)}
              placeholder="Search name, email, phone, or site…"
            />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="filter-select">
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="in_progress">In progress</option>
            <option value="closed">Closed</option>
          </select>
          <button type="button" className="btn ghost small" onClick={() => load(1)}>Refresh</button>
        </div>
        {error && <div className="error-box">{error}</div>}
        <div className="table-card query-table">
          <div className="data-table queries-head">
            <span>Contact</span><span>Website</span><span>Services</span><span>Message</span><span>Status</span><span>Received</span>
          </div>
          {rows.map((row) => (
            <div className="data-table queries-row" key={row.id}>
              <div>
                <strong>{row.name}</strong>
                <small>{row.email}</small>
                {row.phone && <small>{row.phone}</small>}
              </div>
              <span className="truncate">{row.website || "—"}</span>
              <span>{(row.services || []).join(", ") || "—"}</span>
              <span className="query-message">{row.message || "—"}</span>
              <select value={row.status} onChange={(e) => setRowStatus(row.id, e.target.value)}>
                <option value="new">New</option>
                <option value="in_progress">In progress</option>
                <option value="closed">Closed</option>
              </select>
              <span className="muted">{formatDate(row.created_at)}</span>
            </div>
          ))}
          {!rows.length && <div className="empty-box">No contact requests yet.</div>}
        </div>
        <div className="pager">
          <button type="button" className="btn ghost small" disabled={page <= 1} onClick={() => load(page - 1)}>Previous</button>
          <span>Page {pagination.page || page} of {pagination.totalPages || 1} · {pagination.total ?? 0} total</span>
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
