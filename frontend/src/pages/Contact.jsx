import { useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { CalendarDays, Clock3, Mail, MapPin, MessageSquare, ShieldCheck } from "lucide-react";
import MarketingNav from "../components/MarketingNav";
import MarketingFooter from "../components/MarketingFooter";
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

export default function Contact() {
  const [form, setForm] = useState({
    full_name: "",
    work_email: "",
    company_name: "",
    phone_number: "",
    timeline: "1-2_months",
    budget_range: "5k-15k",
    referral_source: "Google",
    additional_details: "",
    needs_nda: false,
  });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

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
      setError(getErrorMessage(err, "Could not send your message"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="marketing-page home-solid contact-page">
      <MarketingNav />

      <section className="contact-hero page-container">
        <div className="contact-orb contact-orb-a" />
        <div className="contact-orb contact-orb-b" />
        <div className="contact-mark">
          <MessageSquare size={22} />
        </div>
        <h1>Tell us about the site you want audited.</h1>
        <p>
          Share the URL and what is getting in the way. We reply with a clear next step for performance, SEO, and accessibility.
        </p>
        <div className="contact-stats">
          <div>
            <strong>24hrs</strong>
            <span>Reply window</span>
          </div>
          <div>
            <strong>Mon–Fri</strong>
            <span>9:00–18:00 IST</span>
          </div>
        </div>
      </section>

      <section className="contact-body page-container">
        <h2>Get in touch</h2>
        <p className="contact-lead">Send a message and we will respond within 24 hours on business days.</p>

        <div className="contact-glass">
          {done ? (
            <div className="contact-done">
              <ShieldCheck size={28} />
              <h3>Message received</h3>
              <p>We have your details and will follow up at the email you entered.</p>
              <Link to="/" className="btn primary">Back to home</Link>
            </div>
          ) : (
            <form onSubmit={submit}>
              <div className="contact-form-head">
                <h3>Tell us about the project</h3>
                <span>No spam. We reply within 1–2 business days.</span>
              </div>
              {error && <div className="error-box">{error}</div>}
              <div className="contact-grid">
                <label>Full name *
                  <input
                    required
                    value={form.full_name}
                    onChange={(e) => setField("full_name", e.target.value)}
                    placeholder="Satyam Bajpai"
                  />
                </label>
                <label>Work email *
                  <input
                    required
                    type="email"
                    value={form.work_email}
                    onChange={(e) => setField("work_email", e.target.value)}
                    placeholder="you@company.com"
                  />
                </label>
                <label>Company name *
                  <input
                    required
                    value={form.company_name}
                    onChange={(e) => setField("company_name", e.target.value)}
                    placeholder="MetaWave Solution"
                  />
                </label>
                <label>Phone number *
                  <input
                    required
                    value={form.phone_number}
                    onChange={(e) => setField("phone_number", e.target.value)}
                    placeholder="+919876543210"
                  />
                </label>
                <label>Timeline *
                  <select
                    required
                    value={form.timeline}
                    onChange={(e) => setField("timeline", e.target.value)}
                  >
                    {TIMELINES.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                </label>
                <label>Budget range *
                  <select
                    required
                    value={form.budget_range}
                    onChange={(e) => setField("budget_range", e.target.value)}
                  >
                    {BUDGETS.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                </label>
                <label>How did you hear about us? *
                  <select
                    required
                    value={form.referral_source}
                    onChange={(e) => setField("referral_source", e.target.value)}
                  >
                    {REFERRALS.map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>Additional details
                <textarea
                  rows={4}
                  value={form.additional_details}
                  onChange={(e) => setField("additional_details", e.target.value)}
                  placeholder="We are looking for a full-stack development team to build a web application."
                />
              </label>
              <label className="contact-consent">
                <input
                  type="checkbox"
                  checked={form.needs_nda}
                  onChange={(e) => setField("needs_nda", e.target.checked)}
                />
                <span>I need an NDA before sharing more details</span>
              </label>
              <button type="submit" className="btn primary contact-submit" disabled={busy}>
                {busy ? "Sending…" : "Send message"}
              </button>
            </form>
          )}
        </div>

        <div className="contact-direct">
          <h2>Or reach us directly</h2>
          <p>Choose the channel that is easiest.</p>
          <div className="contact-cards">
            <a className="contact-card" href="mailto:contact@plandateseasily.com">
              <Mail size={18} />
              <strong>Email us</strong>
              <span>contact@plandateseasily.com</span>
              <small>A reply within 24 hours</small>
            </a>
            <a className="contact-card" href="mailto:contact@plandateseasily.com?subject=Audit%20review">
              <CalendarDays size={18} />
              <strong>Book a review</strong>
              <span>Write with the site URL</span>
              <small>We schedule a look at the report</small>
            </a>
            <div className="contact-card">
              <MapPin size={18} />
              <strong>Studio</strong>
              <span>RZ-4B, Prem Nagar, Uttam Nagar, Delhi 110059</span>
              <small>Mon–Fri, 9:00–18:00 IST</small>
            </div>
          </div>
          <div className="contact-promise">
            <Clock3 size={16} />
            <div>
              <strong>Fast response</strong>
              <span>We reply to inquiries within 24 hours on business days.</span>
            </div>
          </div>
        </div>
      </section>
      <MarketingFooter />
    </div>
  );
}
