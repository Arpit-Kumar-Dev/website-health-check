import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, Circle, LoaderCircle, AlertTriangle, FileSearch, ArrowRight } from "lucide-react";
import AppShell from "../components/AppShell";
import PublicShell from "../components/PublicShell";
import Topbar from "../components/Topbar";
import StatusBadge from "../components/StatusBadge";
import { api, getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

const stages = [
  ["queued", "Initializing audit"],
  ["collecting", "Discovering pages"],
  ["collecting", "Running Lighthouse"],
  ["processing", "Processing metrics"],
  ["validating", "Validating report"],
  ["complete", "Generating report"],
];

export default function AuditProgress() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let timer;
    async function poll() {
      try {
        const r = await api.get(`/api/audits/${id}/status`);
        setStatus(r.data);
        if (r.data.status === "complete") {
          clearInterval(timer);
          setTimeout(() => navigate(`/results/${id}`), 500);
        }
        if (r.data.status === "failed") clearInterval(timer);
      } catch (e) {
        setError(getErrorMessage(e));
      }
    }
    poll();
    timer = setInterval(poll, 2200);
    return () => clearInterval(timer);
  }, [id, navigate]);

  const active = useMemo(() => {
    const s = status?.status;
    if (s === "queued") return 0;
    if (s === "collecting") return status?.page_stats?.discovered > 0 ? 2 : 1;
    if (s === "processing") return 3;
    if (s === "validating") return 4;
    if (s === "complete") return 5;
    return 1;
  }, [status]);

  const body = (
    <>
      {!user && (
        <div className="public-page-head">
          <div className="eyebrow">AUDIT RUN</div>
          <h1>Audit in progress</h1>
          <p>Keep this tab open. We’ll open your report when Lighthouse finishes.</p>
        </div>
      )}
      {user && <Topbar title="Audit in Progress" subtitle="Website Health Check is crawling pages and running Lighthouse checks." />}
      <div className="content-wrap narrow">
        <div className="progress-hero">
          <div className="progress-domain">
            <span className="eyebrow">LIVE STATUS</span>
            <h2>Website analysis is underway.</h2>
            <p>The backend continues the audit in the background even if you refresh.</p>
          </div>
          <div className="progress-percent">{status?.progress_percent ?? 0}%</div>
        </div>
        <div className="progress-track"><span style={{ width: `${status?.progress_percent ?? 0}%` }} /></div>
        {error && <div className="error-box">{error}</div>}
        <div className="progress-card">
          <div className="progress-card-head">
            <div><strong>Audit status</strong><span>{status?.status || "loading"}</span></div>
            <StatusBadge status={status?.status} />
          </div>
          <div className="progress-list">
            {stages.map(([state, label], i) => {
              const complete = i < active || status?.status === "complete";
              const current = i === active && status?.status !== "complete";
              return (
                <div key={i} className="progress-step">
                  <div className={`step-icon ${complete ? "done" : ""} ${current ? "current" : ""}`}>
                    {complete ? <Check size={14} /> : current ? <LoaderCircle className="spin" size={14} /> : <Circle size={12} />}
                  </div>
                  <div className="step-copy">
                    <strong>{label}</strong>
                    <span>{complete ? "Completed" : current ? "In progress…" : "Pending"}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="page-progress">
            <div><span>Pages discovered</span><strong>{status?.page_stats?.discovered ?? 0}</strong></div>
            <div><span>Pages crawled</span><strong>{status?.page_stats?.completed ?? 0}</strong></div>
            <div><span>Page errors</span><strong>{status?.page_stats?.failed ?? 0}</strong></div>
          </div>
        </div>
        <div className="progress-tip">
          <FileSearch size={18} />
          <div>
            <strong>Did you know?</strong>
            <p>Each discovered page is stored as its own report unit so you can see which URLs pull the site score down.</p>
          </div>
          {user ? (
            <Link to="/history" className="panel-link">Open history <ArrowRight size={13} /></Link>
          ) : (
            <Link to="/register" className="panel-link">Save to an account <ArrowRight size={13} /></Link>
          )}
        </div>
        {status?.status === "failed" && (
          <div className="error-card">
            <AlertTriangle size={19} />
            <div>
              <strong>Audit failed</strong>
              <p>{status.error_message || "The audit could not be completed."}</p>
            </div>
          </div>
        )}
      </div>
    </>
  );

  return user ? <AppShell>{body}</AppShell> : <PublicShell>{body}</PublicShell>;
}
