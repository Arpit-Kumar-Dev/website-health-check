import { useState } from "react";
import axios from "axios";
import { X } from "lucide-react";
import { getErrorMessage } from "../api/client";

const CONTACT_API = "https://api.metawavesolution.com/api/contact";

const TIMELINES = [
  { value: "asap", label: "ASAP" },
  { value: "1-2_months", label: "1–2 months" },
  { value: "3+_months", label: "3+ months" },
];
const BUDGETS = [
  { value: "under_5k", label: "Under 5k" },
  { value: "5k-15k", label: "5k–15k" },
  { value: "15k-50k", label: "15k–50k" },
  { value: "50k+", label: "50k+" },
];
const REFERRALS = ["Google", "LinkedIn", "Referral", "Social media", "Existing client", "Other"];

export default function ContactModal({ open, onClose, defaultWebsite = "", defaultName = "", defaultEmail = "" }) {
  const [form, setForm] = useState({
    full_name: defaultName,
    work_email: defaultEmail,
    company_name: "",
    phone_number: "",
    timeline: "1-2_months",
    budget_range: "5k-15k",
    referral_source: "Google",
    additional_details: defaultWebsite ? `Website: ${defaultWebsite}` : "",
    needs_nda: false,
  });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  function setField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await axios.post(CONTACT_API, {
        full_name: form.full_name.trim(),
        work_email: form.work_email.trim(),
        company_name: form.company_name.trim(),
        phone_number: form.phone_number.trim(),
        timeline: form.timeline,
        budget_range: form.budget_range,
        referral_source: form.referral_source,
        additional_details: form.additional_details.trim(),
        needs_nda: Boolean(form.needs_nda),
      }, {
        headers: { "Content-Type": "application/json" },
        timeout: 30000,
      });
      setDone(true);
    } catch (err) {
      setError(getErrorMessage(err, "Could not send your request"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="drawer-backdrop contact-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="contact-modal" role="dialog" aria-labelledby="contact-title">
        <div className="drawer-head">
          <div>
            <div className="eyebrow">CONTACT</div>
            <h2 id="contact-title">Talk to us about your project</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        {done ? (
          <div className="contact-success">
            <p>Thanks. We received your request and will follow up shortly.</p>
            <button type="button" className="btn primary" onClick={onClose}>Close</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            {error && <div className="error-box">{error}</div>}
            <label>Full name
              <input required value={form.full_name} onChange={(e) => setField("full_name", e.target.value)} />
            </label>
            <label>Work email
              <input required type="email" value={form.work_email} onChange={(e) => setField("work_email", e.target.value)} />
            </label>
            <div className="field-grid two">
              <label>Company name
                <input required value={form.company_name} onChange={(e) => setField("company_name", e.target.value)} />
              </label>
              <label>Phone number
                <input required value={form.phone_number} onChange={(e) => setField("phone_number", e.target.value)} placeholder="+91…" />
              </label>
            </div>
            <div className="field-grid two">
              <label>Timeline
                <select required value={form.timeline} onChange={(e) => setField("timeline", e.target.value)}>
                  {TIMELINES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
              <label>Budget range
                <select required value={form.budget_range} onChange={(e) => setField("budget_range", e.target.value)}>
                  {BUDGETS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
            </div>
            <label>How did you hear about us?
              <select required value={form.referral_source} onChange={(e) => setField("referral_source", e.target.value)}>
                {REFERRALS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label>Additional details
              <textarea
                rows={4}
                value={form.additional_details}
                onChange={(e) => setField("additional_details", e.target.value)}
                placeholder="Tell us about the project…"
              />
            </label>
            <label className="check-row">
              <input type="checkbox" checked={form.needs_nda} onChange={(e) => setField("needs_nda", e.target.checked)} />
              <span>I need an NDA before sharing more details</span>
            </label>
            <div className="drawer-actions">
              <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn primary" disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
