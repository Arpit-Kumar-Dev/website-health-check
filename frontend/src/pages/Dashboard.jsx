import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Gauge, FileText, Activity, CalendarClock } from "lucide-react";
import AppShell from "../components/AppShell";
import Topbar from "../components/Topbar";
import ScoreCard from "../components/ScoreCard";
import StatusBadge from "../components/StatusBadge";
import { api, getErrorMessage } from "../api/client";
import { formatDate, scorePct } from "../utils/format";

export default function Dashboard(){
  const [audits,setAudits]=useState([]); const [loading,setLoading]=useState(true); const [error,setError]=useState("");
  useEffect(()=>{api.get("/api/audits").then(r=>setAudits(r.data.audits||[])).catch(e=>setError(getErrorMessage(e))).finally(()=>setLoading(false));},[]);
  const completed=audits.filter(a=>a.status==="complete");
  const latest=completed[0]; const latestRuns=latest?.lighthouseRuns||[];
  const avg=(key)=>{const v=completed.flatMap(a=>a.lighthouseRuns||[]).map(x=>Number(x[key])).filter(Number.isFinite);return v.length?v.reduce((s,n)=>s+n,0)/v.length:null;};
  return <AppShell><Topbar title="Dashboard" subtitle="Track, analyze, and optimize your websites." action={<Link to="/new-audit" className="btn primary small">+ New Audit <ArrowRight size={14}/></Link>}/><div className="content-wrap">
    <div className="welcome-banner"><div><span className="eyebrow">AUDIT PROGRESS</span><h2>See what changed across your website audits.</h2><p>Every crawl becomes a report you can revisit, compare and act on.</p></div><div className="banner-art"><Gauge size={58}/></div></div>
    {error&&<div className="error-box">{error}</div>}
    <div className="metric-grid four"><ScoreCard label="Avg. Performance" value={avg("performance_score")} subtitle={`${completed.length} completed audits`}/><ScoreCard label="Avg. SEO" value={avg("seo_score")} subtitle="Across stored Lighthouse runs"/><ScoreCard label="Avg. Accessibility" value={avg("accessibility_score")} subtitle="Page + device coverage"/><div className="metric-card"><div className="metric-card-top"><span>Audit volume</span><Activity size={15}/></div><div className="metric-value-row"><strong>{audits.length}</strong><span className="micro-state good">● history</span></div><div className="metric-subtitle">{audits.filter(a=>a.status!=="complete").length} active or failed</div></div></div>
    <div className="section-grid two-col"><section className="panel"><div className="panel-head"><div><h3>Audit activity</h3><p>Recent audit status</p></div><Link className="panel-link" to="/history">View all <ArrowRight size={13}/></Link></div><div className="activity-list">{audits.slice(0,7).map(a=><div className="activity-row" key={a.id}><div className="activity-dot"><FileText size={14}/></div><div className="activity-main"><strong>{a.target_url}</strong><span>{formatDate(a.created_at,true)}</span></div><StatusBadge status={a.status}/><div className="activity-score">{scorePct((a.lighthouseRuns||[])[0]?.performance_score)??"—"}</div></div>)}{!audits.length&&!loading&&<div className="empty-box">No audits yet. Start your first site audit.</div>}</div></section><section className="panel"><div className="panel-head"><div><h3>Latest result</h3><p>Most recent completed audit</p></div></div>{latest?<div className="latest-result"><div className="latest-domain"><strong>{latest.target_url}</strong><span>{formatDate(latest.completed_at,true)}</span></div><div className="latest-score-row">{["performance_score","seo_score","accessibility_score","best_practices_score"].map((k,i)=><div key={k}><span>{["Performance","SEO","Accessibility","Best Practices"][i]}</span><strong>{scorePct(latestRuns.find(r=>r.device_preset==="desktop")?.[k] ?? latestRuns[0]?.[k]) ?? "—"}</strong></div>)}</div><Link to={`/results/${latest.id}`} className="btn ghost">Open full report <ArrowRight size={14}/></Link></div>:<div className="empty-box">Your completed site report will appear here.</div>}</section></div>
    <div className="section-grid three-col"><div className="insight-card"><CalendarClock size={18}/><div><h4>Scheduled audits</h4><p>Use the admin scheduler layer next. The API is ready to grow into recurring checks.</p></div></div><div className="insight-card"><Gauge size={18}/><div><h4>Page coverage</h4><p>Full-site audits crawl same-origin internal pages instead of stopping at the URL you paste.</p></div></div><div className="insight-card"><Activity size={18}/><div><h4>Next action</h4><p>Open a report and review the Pages and Insights tabs for the highest-impact work.</p></div></div></div>
  </div></AppShell>;
}
