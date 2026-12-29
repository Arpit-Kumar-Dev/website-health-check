import { useEffect, useState } from "react";
import { Plus, Save, Trash2, Edit3, X } from "lucide-react";
import AppShell from "../components/AppShell";
import Topbar from "../components/Topbar";
import { api, getErrorMessage } from "../api/client";

const blank = {
  name: "",
  slug: "",
  price_inr: 0,
  audit_limit: 3,
  description: "",
  badge_color: "#ff2d4b",
  featuresText: "",
  is_active: true,
  is_default: false,
  sort_order: 0,
};

export default function AdminPlans() {
  const [plans, setPlans] = useState([]);
  const [editing, setEditing] = useState(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ totalPages: 1, total: 0 });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(next = page) {
    setError("");
    try {
      const r = await api.get(`/api/admin/plans?limit=10&page=${next}`);
      setPlans(r.data.plans || []);
      setPagination(r.data.pagination || { totalPages: 1, total: 0, page: next });
      setPage(next);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  useEffect(() => { load(1); }, []);

  function openCreate() {
    setEditing({ ...blank });
  }

  function openEdit(p) {
    setEditing({
      ...p,
      featuresText: (p.features || []).join("\n"),
      audit_limit: p.audit_limit == null ? "" : p.audit_limit,
    });
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      const payload = {
        name: editing.name,
        slug: editing.slug || editing.name,
        price_inr: Number(editing.price_inr) || 0,
        audit_limit: editing.audit_limit === "" ? null : Number(editing.audit_limit),
        description: editing.description,
        badge_color: editing.badge_color,
        features: editing.featuresText,
        is_active: Boolean(editing.is_active),
        is_default: Boolean(editing.is_default),
        sort_order: Number(editing.sort_order) || 0,
      };
      if (editing.id) await api.put(`/api/admin/plans/${editing.id}`, payload);
      else await api.post("/api/admin/plans", payload);
      setEditing(null);
      await load(page);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this plan?")) return;
    try {
      await api.delete(`/api/admin/plans/${id}`);
      await load(page);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  return (
    <AppShell admin>
      <Topbar
        title="Subscriptions"
        subtitle="Create plans, edit prices, and manage feature pointers."
        action={<button type="button" className="btn primary small" onClick={openCreate}><Plus size={14} /> New plan</button>}
      />
      <div className="content-wrap">
        {error && <div className="error-box">{error}</div>}
        <div className="table-card">
          <div className="data-table plans-head">
            <span>Plan</span><span>Price</span><span>Audits</span><span>Status</span><span>Order</span><span />
          </div>
          {plans.map((p) => (
            <div className="data-table plans-row" key={p.id}>
              <div>
                <strong style={{ color: p.badge_color }}>{p.name}</strong>
                <small>/{p.slug}{p.is_default ? " · default" : ""}</small>
              </div>
              <span>₹{p.price_inr}</span>
              <span>{p.audit_limit == null ? "Unlimited" : p.audit_limit}</span>
              <span>{p.is_active ? "Active" : "Hidden"}</span>
              <span>{p.sort_order}</span>
              <div className="row-actions">
                <button type="button" onClick={() => openEdit(p)}><Edit3 size={14} /></button>
                <button type="button" className="danger" onClick={() => remove(p.id)}><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
          {!plans.length && <div className="empty-box">No plans yet.</div>}
        </div>
        <div className="pager">
          <button type="button" className="btn ghost small" disabled={page <= 1} onClick={() => load(page - 1)}>Previous</button>
          <span>Page {pagination.page || page} of {pagination.totalPages || 1}</span>
          <button type="button" className="btn ghost small" disabled={(pagination.page || page) >= (pagination.totalPages || 1)} onClick={() => load(page + 1)}>Next</button>
        </div>

        {editing && (
          <div className="drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setEditing(null)}>
            <div className="drawer">
              <div className="drawer-head">
                <div>
                  <div className="eyebrow">PLAN EDITOR</div>
                  <h2>{editing.id ? "Edit plan" : "New plan"}</h2>
                </div>
                <button type="button" className="icon-button" onClick={() => setEditing(null)}><X size={16} /></button>
              </div>
              <label>Name<input value={editing.name} onChange={(e) => setEditing((x) => ({ ...x, name: e.target.value }))} /></label>
              <label>Slug<input value={editing.slug} onChange={(e) => setEditing((x) => ({ ...x, slug: e.target.value }))} placeholder="silver" /></label>
              <div className="field-grid two">
                <label>Price (INR)<input type="number" value={editing.price_inr} onChange={(e) => setEditing((x) => ({ ...x, price_inr: e.target.value }))} /></label>
                <label>Audit limit<input type="number" value={editing.audit_limit} onChange={(e) => setEditing((x) => ({ ...x, audit_limit: e.target.value }))} placeholder="blank = unlimited" /></label>
              </div>
              <label>Badge color<input value={editing.badge_color} onChange={(e) => setEditing((x) => ({ ...x, badge_color: e.target.value }))} /></label>
              <label>Description<textarea rows={2} value={editing.description || ""} onChange={(e) => setEditing((x) => ({ ...x, description: e.target.value }))} /></label>
              <label>Feature pointers (one per line)<textarea rows={6} value={editing.featuresText || ""} onChange={(e) => setEditing((x) => ({ ...x, featuresText: e.target.value }))} placeholder={"Analytics features\nAI recommendations"} /></label>
              <div className="field-grid two">
                <label>Sort order<input type="number" value={editing.sort_order} onChange={(e) => setEditing((x) => ({ ...x, sort_order: e.target.value }))} /></label>
                <label className="check-row" style={{ marginTop: 22 }}>
                  <input type="checkbox" checked={Boolean(editing.is_active)} onChange={(e) => setEditing((x) => ({ ...x, is_active: e.target.checked }))} />
                  <span>Active</span>
                </label>
              </div>
              <label className="check-row">
                <input type="checkbox" checked={Boolean(editing.is_default)} onChange={(e) => setEditing((x) => ({ ...x, is_default: e.target.checked }))} />
                <span>Default plan for new users</span>
              </label>
              <div className="drawer-actions">
                <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button>
                <button type="button" className="btn primary" disabled={busy} onClick={save}><Save size={14} /> Save plan</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
