import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Globe2, LoaderCircle, Mail, ShieldCheck, X } from "lucide-react";
import { api, getErrorMessage, saveReportToken } from "../api/client";

export default function GuestAuditDialog({ url, onClose }) {
  const [step, setStep] = useState("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  const closeButton = useRef(null);
  const busyRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const reduced = useReducedMotion();
  busyRef.current = busy;
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    function onKey(event) {
      if (event.key === "Escape" && !busyRef.current) onCloseRef.current();
      if (event.key === "Tab") {
        const controls = [...(dialog.current?.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]') || [])];
        if (!controls.length) { event.preventDefault(); return; }
        const first = controls[0], last = controls[controls.length - 1];
        if (!dialog.current?.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
        else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", onKey); previous?.focus(); };
  }, []);

  async function sendCode(event) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const { data } = await api.post("/api/audits/guest-otp", { name: name.trim(), email: email.trim() });
      setChallengeId(data.challengeId); setOtp(""); setStep("otp");
    } catch (err) { setError(getErrorMessage(err, "We couldn’t send the code. Please try again.")); }
    finally { setBusy(false); }
  }

  async function verifyAndScan(event) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const { data } = await api.post("/api/audits/guest-otp/verify", { challengeId, otp: otp.trim() });
      const result = await api.post("/api/audits", { url, name: name.trim(), email: email.trim(), consent_accepted: true, guest_proof: data.guest_proof, audit_type: "standard", device_type: "both", crawl_pages: true, max_pages: 25 });
      saveReportToken(result.data.auditId, result.data.reportToken);
      setStep("done");
    } catch (err) { setError(getErrorMessage(err, "We couldn’t start the audit. Please try again.")); }
    finally { setBusy(false); }
  }

  return <motion.div className="ap-dialog-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <motion.div className="ap-dialog" ref={dialog} role="dialog" aria-modal="true" aria-labelledby="guest-dialog-title" aria-describedby="guest-dialog-description" initial={{ opacity: 0, y: reduced ? 0 : 18, scale: reduced ? 1 : 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: reduced ? 0 : 10 }}>
      <button className="ap-dialog-close" type="button" ref={closeButton} onClick={onClose} disabled={busy} aria-label="Close audit dialog"><X size={20} /></button>
      <span className="ap-dialog-icon">{step === "done" ? <Check size={25} /> : <Mail size={25} />}</span>
      <span className="ap-section-kicker">{step === "done" ? "YOUR NEXT STEP IS ON ITS WAY" : "YOUR FREE WEBSITE AUDIT"}</span>
      <h2 id="guest-dialog-title">{step === "details" ? "A little introduction." : step === "otp" ? "Check your inbox." : "Your audit is queued."}</h2>
      <p id="guest-dialog-description">{step === "details" ? "Tell us where to send your report. We’ll verify your email with a one-time code." : step === "otp" ? `Enter the 6-digit code we sent to ${email}.` : `We’ll email the report link to ${email} when it’s ready. You can close this window.`}</p>
      <div className="ap-dialog-url"><Globe2 size={15} /><span>{url}</span></div>
      {error && <div className="ap-form-error" role="alert">{error}</div>}
      <AnimatePresence mode="wait" initial={false}><motion.div key={step} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} onAnimationStart={() => { if (!dialog.current?.contains(document.activeElement)) closeButton.current?.focus(); }} onAnimationComplete={() => { if (step === "otp") dialog.current?.querySelector('[name="otp"]')?.focus(); else if (step === "details") dialog.current?.querySelector('#guest-name')?.focus(); else closeButton.current?.focus(); }}>
        {step === "details" ? <form onSubmit={sendCode} className="ap-dialog-form"><label htmlFor="guest-name">Your name<input id="guest-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={150} disabled={busy} /></label><label htmlFor="guest-email">Email address<input id="guest-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={busy} /></label><p className="ap-dialog-consent"><ShieldCheck size={15} /> By continuing, you authorize an audit of this public website and agree to receive the verification code and report by email.</p><button type="submit" className="ap-button" disabled={busy || !name.trim() || !email.trim()}>{busy ? <><LoaderCircle className="ap-spin" size={17} /> Sending code…</> : <>Send verification code <ArrowRight size={16} /></>}</button><small>No account is created. No credit card needed.</small></form>
          : step === "otp" ? <form onSubmit={verifyAndScan} className="ap-dialog-form"><label htmlFor="guest-otp">Verification code<input id="guest-otp" name="otp" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required disabled={busy} /></label><button type="submit" className="ap-button" disabled={busy || otp.length !== 6}>{busy ? <><LoaderCircle className="ap-spin" size={17} /> Starting your audit…</> : <>Verify & start audit <ArrowRight size={16} /></>}</button><div className="ap-code-actions"><button type="button" disabled={busy} onClick={() => { setStep("details"); setError(""); }}><ArrowLeft size={13} /> Change email</button><button type="button" disabled={busy} onClick={sendCode}>Resend code</button></div></form>
          : <div className="ap-dialog-done"><p><Check size={15} /> Discover pages <span>→</span> Measure <span>→</span> Deliver</p><Link to="/register" className="ap-button">Create an account for audit history <ArrowRight size={16} /></Link><button type="button" className="ap-text-link" onClick={onClose}>Back to the website</button></div>}
      </motion.div></AnimatePresence>
    </motion.div>
  </motion.div>;
}
