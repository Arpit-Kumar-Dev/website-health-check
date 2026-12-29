import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import Brand from "../components/Brand";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../api/client";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const next = new URLSearchParams(location.search).get("next") || "/dashboard";

  useEffect(() => {
    if (!user) return;
    navigate(
      user.role === "admin" && next.startsWith("/admin") ? next : user.role === "admin" ? "/admin" : next,
      { replace: true }
    );
  }, [user, navigate, next]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const u = await login(email, password);
      navigate(u.role === "admin" ? (next.startsWith("/admin") ? next : "/admin") : next, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to sign in"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <motion.div
        className="auth-panel"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <Brand />
        <h1>Welcome back</h1>
        <p>Sign in to continue to your Website Health Check workspace.</p>
        <form onSubmit={submit}>
          {error && <div className="error-box">{error}</div>}
          <label>
            Email
            <div className="input-wrap">
              <Mail size={16} />
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="you@company.com" required />
            </div>
          </label>
          <label>
            Password
            <div className="input-wrap">
              <LockKeyhole size={16} />
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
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
          <button className="btn primary full" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight size={16} />
          </button>
        </form>
        <div className="auth-divider"><span>New to Website Health Check?</span></div>
        <Link className="btn ghost full" to="/register">Create account</Link>
        <small className="auth-hint">Guest audits do not require an account. Create one later to keep history on your profile.</small>
      </motion.div>
    </div>
  );
}
