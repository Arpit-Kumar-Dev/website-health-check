import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, LockKeyhole, Mail, UserRound, ShieldCheck, Eye, EyeOff, RefreshCw } from "lucide-react";
import Brand from "../components/Brand";
import { api, getErrorMessage } from "../api/client";

export default function Register() {
  const [step, setStep] = useState("form"); // form | otp
  const [form, setForm] = useState({ username: "", email: "", password: "", terms_accepted: true });
  const [otp, setOtp] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [challengeId, setChallengeId] = useState("");
  const [hintEmail, setHintEmail] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [resentOk, setResentOk] = useState(false);

  function onChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await api.post("/api/auth/register", form);
      setChallengeId(r.data.challengeId);
      setHintEmail(r.data.email || form.email);
      if (r.data.devOtp) setDevOtp(r.data.devOtp);
      setStep("otp");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to start registration"));
    } finally {
      setBusy(false);
    }
  }

  async function confirmOtp(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await api.post("/api/auth/verify-otp", { challengeId, otp: otp.trim() });
      localStorage.setItem("auditpro_auth_token", r.data.authToken);
      // Refresh auth context via login-equivalent: reload user from /me
      window.location.href = r.data.user?.role === "admin" ? "/admin" : "/dashboard";
    } catch (err) {
      setError(getErrorMessage(err, "OTP verification failed"));
      setBusy(false);
    }
  }

  async function resend() {
    setError("");
    setResentOk(false);
    setResending(true);
    try {
      const r = await api.post("/api/auth/resend-otp", { challengeId });
      if (r.data.devOtp) setDevOtp(r.data.devOtp);
      setResentOk(true);
    } catch (err) {
      setError(getErrorMessage(err, "Could not resend OTP"));
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-panel wide">
        <Brand />
        <h1>{step === "otp" ? "Verify your email" : "Create your Website Health Check account"}</h1>
        <p>
          {step === "otp"
            ? `Enter the 6-digit code sent to ${hintEmail}. Your account is created only after verification.`
            : "We’ll email you a one-time password (OTP). After you verify, your account is created as Verified."}
        </p>

        {error && <div className="error-box">{error}</div>}

        {step === "otp" ? (
          <form onSubmit={confirmOtp}>
            <label>
              Verification code
              <div className="input-wrap">
                <ShieldCheck size={16} />
                <input
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="6-digit OTP"
                  required
                  minLength={6}
                  maxLength={6}
                />
              </div>
            </label>
            {devOtp && (
              <div className="notice-box">Dev fallback OTP (SMTP failed): <strong>{devOtp}</strong></div>
            )}
            <div className="otp-actions">
              <button className="btn primary full" disabled={busy || resending || otp.length !== 6}>
                {busy ? "Verifying…" : "Verify & create account"} <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="btn otp-resend full"
                disabled={busy || resending}
                onClick={resend}
              >
                <RefreshCw size={15} className={resending ? "spin" : undefined} />
                {resending ? "Sending a new code…" : "Resend OTP"}
              </button>
              {resentOk && <p className="otp-resent-note">A new code was sent to your email.</p>}
            </div>
            <button type="button" className="text-link otp-back-link" onClick={() => setStep("form")}>
              ← Change email / details
            </button>
          </form>
        ) : (
          <form onSubmit={submit}>
            <label>
              Name
              <div className="input-wrap">
                <UserRound size={16} />
                <input name="username" value={form.username} onChange={onChange} placeholder="Ritesh Singh" required />
              </div>
            </label>
            <label>
              Email
              <div className="input-wrap">
                <Mail size={16} />
                <input name="email" value={form.email} onChange={onChange} type="email" placeholder="you@company.com" required />
              </div>
            </label>
            <label>
              Password
              <div className="input-wrap">
                <LockKeyhole size={16} />
                <input
                  name="password"
                  value={form.password}
                  onChange={onChange}
                  type={showPassword ? "text" : "password"}
                  minLength={8}
                  placeholder="At least 8 characters"
                  required
                />
                <button
                  type="button"
                  className="pwd-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>
            <label className="check-row">
              <input name="terms_accepted" type="checkbox" checked={form.terms_accepted} onChange={onChange} required />
              <span>I accept the terms and privacy policy</span>
            </label>
            <button className="btn primary full" disabled={busy}>
              {busy ? "Sending OTP…" : "Send verification OTP"} <ArrowRight size={16} />
            </button>
          </form>
        )}

        <div className="auth-divider"><span>Already have an account?</span></div>
        <Link className="btn ghost full" to="/login">Sign in</Link>
      </div>
    </div>
  );
}
