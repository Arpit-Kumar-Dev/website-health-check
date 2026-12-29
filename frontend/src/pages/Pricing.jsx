import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Crown, LoaderCircle, Sparkles, Zap } from "lucide-react";
import AppShell from "../components/AppShell";
import Topbar from "../components/Topbar";
import { api, getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

function loadRazorpay() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export default function Pricing() {
  const { user, setUser, refreshUser } = useAuth();
  const [plans, setPlans] = useState([]);
  const [keyId, setKeyId] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    api.get("/api/subscriptions/plans")
      .then((r) => {
        setPlans(r.data.plans || []);
        setKeyId(r.data.razorpayKeyId);
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  async function subscribe(plan) {
    setError("");
    setBusyId(plan.id);
    try {
      const r = await api.post("/api/subscriptions/checkout", { planId: plan.id });
      if (r.data.free) {
        if (r.data.user) setUser((u) => ({ ...u, ...r.data.user }));
        await refreshUser?.();
        setBusyId("");
        return;
      }

      const ok = await loadRazorpay();
      if (!ok || !window.Razorpay) {
        setError("Could not load Razorpay checkout. Check your network.");
        setBusyId("");
        return;
      }

      const rzp = new window.Razorpay({
        key: r.data.keyId || keyId,
        amount: r.data.amount,
        currency: r.data.currency || "INR",
        name: "Website Health Check",
        description: `${plan.name} subscription`,
        order_id: r.data.orderId,
        prefill: { email: user?.email, name: user?.username || "" },
        theme: { color: "#ff2d4b" },
        handler: async (response) => {
          try {
            const verified = await api.post("/api/subscriptions/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            if (verified.data.user) setUser((u) => ({ ...u, ...verified.data.user }));
            await refreshUser?.();
          } catch (err) {
            setError(getErrorMessage(err, "Payment verification failed"));
          } finally {
            setBusyId("");
          }
        },
        modal: { ondismiss: () => setBusyId("") },
      });
      rzp.open();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to start checkout"));
      setBusyId("");
    }
  }

  const currentSlug = user?.plan?.slug;

  return (
    <AppShell>
      <Topbar title="Subscriptions" subtitle="Upgrade for more audits, analytics, and AI recommendations." />
      <div className="content-wrap">
        {error && <div className="error-box">{error}</div>}
        <div className="pricing-grid">
          {plans.map((plan) => {
            const current = currentSlug === plan.slug;
            const Icon = plan.slug === "gold" ? Crown : plan.slug === "silver" ? Zap : Sparkles;
            return (
              <div className={`pricing-card ${current ? "current" : ""} ${plan.slug === "gold" ? "featured" : ""}`} key={plan.id}>
                <div className="pricing-card-top" style={{ color: plan.badge_color || "#ff2d4b" }}>
                  <Icon size={18} />
                  <strong>{plan.name}</strong>
                </div>
                <div className="pricing-price">
                  <span>₹</span>{plan.price_inr}
                  <small>{plan.price_inr === 0 ? "forever" : "one-time"}</small>
                </div>
                <p className="pricing-desc">{plan.description}</p>
                <ul className="pricing-features">
                  {(plan.features || []).map((f) => (
                    <li key={f}><Check size={14} /> {f}</li>
                  ))}
                  <li><Check size={14} /> {plan.audit_limit == null ? "Unlimited audits" : `${plan.audit_limit} audits`}</li>
                </ul>
                <button
                  type="button"
                  className={`btn ${plan.slug === "gold" ? "primary" : "ghost"} full`}
                  disabled={current || busyId === plan.id}
                  onClick={() => subscribe(plan)}
                >
                  {busyId === plan.id ? <><LoaderCircle className="spin" size={15} /> Processing…</> : current ? "Current plan" : plan.price_inr === 0 ? "Select Free" : "Subscribe with Razorpay"}
                </button>
              </div>
            );
          })}
        </div>
        {!plans.length && <div className="empty-box">No plans available yet.</div>}
        <p className="pricing-note">
          Payments are processed by Razorpay. Configure <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> in the backend <code>.env</code>.
          Need help? <Link to="/new-audit">Start an audit</Link> on your current plan.
        </p>
      </div>
    </AppShell>
  );
}
