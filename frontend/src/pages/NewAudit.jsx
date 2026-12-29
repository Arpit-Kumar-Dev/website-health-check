import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, Globe2, MonitorSmartphone } from "lucide-react";
import ContactModal from "../components/ContactModal";
import AppShell from "../components/AppShell";
import Topbar from "../components/Topbar";
import { api, getErrorMessage, saveReportToken } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function NewAudit() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [params] = useSearchParams();
  const initialUrl = params.get("url") || "";

  const [form, setForm] = useState({
    url: initialUrl,
    device_type: "desktop",
    max_pages: 25,
    consent_accepted: true,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const remaining = user?.audits_remaining;
  const atLimit = user?.role !== "admin" && remaining != null && remaining <= 0;

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (atLimit) {
      setContactOpen(true);
      setError("Your audit chances are used up. Contact us for SEO, optimization, and analytics help.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        url: form.url,
        device_type: form.device_type,
        max_pages: form.max_pages,
        audit_type: "standard",
        crawl_pages: true,
        consent_accepted: form.consent_accepted,
        name: user?.username || user?.email?.split("@")[0] || "User",
        email: user?.email,
      };
      const r = await api.post("/api/audits", payload);
      saveReportToken(r.data.auditId, r.data.reportToken);
      if (refreshUser) await refreshUser();
      navigate(`/progress/${r.data.auditId}`);
    } catch (err) {
      setError(getErrorMessage(err, "Could not start audit"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <Topbar title="New Audit" subtitle="Paste a URL — we crawl pages and run mobile + desktop Lighthouse." />
      <div className="content-wrap narrow">
        <motion.form
          className="form-card"
          onSubmit={submit}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          {error && <div className="error-box">{error}</div>}
          {user?.role !== "admin" && (
            <div className="quota-banner">
              Audits used: <strong>{user?.audit_count ?? 0}</strong>
              {user?.audit_limit == null ? " · Unlimited" : ` / ${user.audit_limit}`}
              <span>· {remaining == null ? "Unlimited" : `${Math.max(0, remaining)} left`}{user?.plan?.name && !/^free$/i.test(user.plan.name) ? ` on ${user.plan.name}` : ""}</span>
            </div>
          )}

          <div className="form-section">
            <div className="form-section-head">
              <div>
                <span className="eyebrow">1 · TARGET</span>
                <h2>Website to audit</h2>
                <p>Running as {user?.email}. Internal pages are crawled automatically.</p>
              </div>
              <Globe2 size={22} />
            </div>
            <label>
              Website URL <span className="required">*</span>
              <input
                value={form.url}
                onChange={(e) => update("url", e.target.value)}
                placeholder="https://example.com"
                required
              />
            </label>
          </div>

          <div className="form-section">
            <div className="form-section-head">
              <div>
                <span className="eyebrow">2 · DEVICES & DEPTH</span>
                <h2>How deep should we go?</h2>
                <p>Choose device profiles and the page discovery cap.</p>
              </div>
              <MonitorSmartphone size={22} />
            </div>
            <div className="field-grid two">
              <label>
                Device profile
                <select value={form.device_type} onChange={(e) => update("device_type", e.target.value)}>
                  <option value="desktop">Desktop only</option>
                  <option value="mobile">Mobile only</option>
                  <option value="both">Both (Desktop + Mobile)</option>
                </select>
              </label>
              <label>
                Max pages
                <select value={form.max_pages} onChange={(e) => update("max_pages", Number(e.target.value))}>
                  <option value={10}>10 pages</option>
                  <option value={25}>25 pages</option>
                  <option value={50}>50 pages</option>
                </select>
              </label>
            </div>
          </div>

          <label className="check-row">
            <input
              type="checkbox"
              checked={form.consent_accepted}
              onChange={(e) => update("consent_accepted", e.target.checked)}
              required
            />
            <span>I confirm I have permission to audit this public website.</span>
          </label>
          <div className="form-actions">
            {atLimit ? (
              <button type="button" className="btn primary" onClick={() => setContactOpen(true)}>
                Contact us
              </button>
            ) : (
              <button className="btn primary" disabled={busy || !form.consent_accepted}>
                {busy ? "Starting audit…" : "Start Audit"} <ArrowRight size={16} />
              </button>
            )}
          </div>
        </motion.form>
        {contactOpen && (
          <ContactModal
            open
            onClose={() => setContactOpen(false)}
            defaultWebsite={form.url}
            defaultName={user?.username || ""}
            defaultEmail={user?.email || ""}
          />
        )}
      </div>
    </AppShell>
  );
}
