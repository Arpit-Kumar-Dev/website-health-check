import { useEffect, useState } from "react";
import { Search, Shield, Trash2, UserCheck, Users as UsersIcon, Globe2, Mail } from "lucide-react";
import AppShell from "../components/AppShell";
import Topbar from "../components/Topbar";
import StatusBadge from "../components/StatusBadge";
import { api, getErrorMessage } from "../api/client";
import { formatDate } from "../utils/format";

export default function AdminUsers() {
  const [mode, setMode] = useState("registered");
  const [registered, setRegistered] = useState([]);
  const [guests, setGuests] = useState([]);
  const [q, setQ] = useState("");
  const [verifiedFilter, setVerifiedFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ totalPages: 1, total: 0, page: 1 });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(nextPage = 1) {
    setError("");
    try {
      if (mode === "registered") {
        const p = new URLSearchParams({ limit: "10", page: String(nextPage), search: q });
        if (verifiedFilter) p.set("verified", verifiedFilter);
        const r = await api.get(`/api/admin/users/registered?${p}`);
        setRegistered(r.data.users || []);
        setPagination(r.data.pagination || { page: nextPage, totalPages: 1, total: 0 });
      } else {
        const r = await api.get(`/api/admin/users/unregistered?limit=10&page=${nextPage}&search=${encodeURIComponent(q)}`);
        setGuests(r.data.users || []);
        setPagination(r.data.pagination || { page: nextPage, totalPages: 1, total: 0 });
      }
      setPage(nextPage);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  useEffect(() => { load(1); }, [mode, verifiedFilter]);

  async function role(id, nextRole) {
    setBusy(true);
    try {
      await api.patch(`/api/admin/users/registered/${id}/role`, { role: nextRole });
      await load(page);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function del(id) {
    if (!window.confirm("Soft-delete this user?")) return;
    setBusy(true);
    try {
      await api.delete(`/api/admin/users/registered/${id}`);
      await load(page);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell admin>
      <Topbar title="Users" subtitle="Registered accounts and non-registered guest identities from audits." />
      <div className="content-wrap">
        <div className="segmented">
          <button type="button" className={mode === "registered" ? "active" : ""} onClick={() => setMode("registered")}>
            <UsersIcon size={15} /> Registered
          </button>
          <button type="button" className={mode === "guests" ? "active" : ""} onClick={() => setMode("guests")}>
            <Globe2 size={15} /> Non-registered
          </button>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load(1)}
              placeholder={mode === "registered" ? "Search email or name…" : "Search email, name or URL…"}
            />
          </div>
          {mode === "registered" && (
            <select value={verifiedFilter} onChange={(e) => setVerifiedFilter(e.target.value)} className="filter-select">
              <option value="">All verification</option>
              <option value="true">Verified only</option>
              <option value="false">Unverified only</option>
            </select>
          )}
          <button type="button" className="btn ghost small" onClick={() => load(1)}>Refresh</button>
        </div>

        {error && <div className="error-box">{error}</div>}

        <div className="table-card">
          {mode === "registered" ? (
            <>
              <div className="data-table users-head">
                <span>User</span><span>Verified</span><span>Audits</span><span>Role</span><span>Joined</span><span>Actions</span>
              </div>
              {registered.map((u) => (
                <div className="data-table users-row" key={u.id}>
                  <div className="user-table-cell">
                    <div className="avatar mini">{(u.username || u.email).slice(0, 2).toUpperCase()}</div>
                    <div>
                      <strong>{u.username || "Unnamed"}</strong>
                      <small><Mail size={11} /> {u.email}</small>
                    </div>
                  </div>
                  <StatusBadge status={u.email_verified_at ? "verified" : "unverified"} />
                  <span>{u.total_audits}</span>
                  <span className="role-pill"><Shield size={12} /> {u.role}</span>
                  <span className="muted">{formatDate(u.registered_at)}</span>
                  <div className="row-actions">
                    <button type="button" disabled={busy} title="Make admin" onClick={() => role(u.id, "admin")}><Shield size={14} /></button>
                    <button type="button" disabled={busy} title="Make user" onClick={() => role(u.id, "user")}><UserCheck size={14} /></button>
                    <button type="button" disabled={busy} className="danger" title="Soft delete" onClick={() => del(u.id)}><Trash2 size={14} /></button>
                  </div>
                </div>
              ))}
          {!registered.length && <div className="empty-box">No registered users found.</div>}
            </>
          ) : (
            <>
              <div className="data-table guests-head">
                <span>Guest</span><span>Audits</span><span>First audit</span><span>Last audit</span><span>Recent URL</span>
              </div>
              {guests.map((g) => (
                <div className="data-table guests-row" key={g.email}>
                  <div>
                    <strong>{g.name || "Guest"}</strong>
                    <small>{g.email}</small>
                  </div>
                  <span>{g.total_audits}</span>
                  <span className="muted">{formatDate(g.first_audit_at)}</span>
                  <span className="muted">{formatDate(g.last_audit_at)}</span>
                  <span className="truncate">{g.urls?.[0]?.url || "—"}</span>
                </div>
              ))}
              {!guests.length && <div className="empty-box">No non-registered audit identities found.</div>}
            </>
          )}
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
