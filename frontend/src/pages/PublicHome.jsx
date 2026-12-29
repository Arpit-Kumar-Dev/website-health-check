import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion, useInView, useReducedMotion, useScroll, useSpring } from "motion/react";
import { ArrowDown, ArrowRight, Check, ChevronDown, Gauge, Globe2, Layers3, ListChecks, Monitor, Pause, Play, Search, ShieldCheck, Smartphone, Sparkles, Target, Accessibility, Zap } from "lucide-react";
import MarketingNav from "../components/MarketingNav";
import MarketingFooter from "../components/MarketingFooter";
import GuestAuditDialog from "../components/GuestAuditDialog";
import FuturisticBackground from "../components/FuturisticBackground";
import { useAuth } from "../context/AuthContext";
import "../styles/home.css";
import "../styles/future-home.css";

const ease = [0.22, 1, 0.36, 1];
const checks = [
  { icon: Gauge, name: "Performance", title: "Make every second count.", text: "Find heavy images, slow scripts, and loading bottlenecks that stand between your visitors and a great experience.", detail: "Loading speed · Core Web Vitals" },
  { icon: Search, name: "SEO", title: "Help the right people find you.", text: "Check page titles, descriptions, indexability, and the technical foundations that help search engines understand your pages.", detail: "Discoverability · On-page checks" },
  { icon: Accessibility, name: "Accessibility", title: "Build for more of your visitors.", text: "Surface contrast, labeling, and navigation issues with automated checks, then use the findings to guide a more inclusive experience.", detail: "Contrast · Labels · Navigation" },
  { icon: ShieldCheck, name: "Best practices", title: "Keep your foundations strong.", text: "Spot browser errors, outdated patterns, and other Lighthouse findings that can affect the quality of your website.", detail: "Browser health · Modern standards" },
];
const faqs = [
  ["What does a website audit check?", "Website Health Check uses Lighthouse to evaluate performance, accessibility, SEO, and web best practices. Your report includes page-level scores, loading metrics, and issues to help you decide what to improve first."],
  ["Can I try it without creating an account?", "Yes. Enter a public website URL, then verify your email with a one-time code to start a guest audit. We’ll send a report link to that address when the audit is ready. No credit card is needed."],
  ["Does it check more than the homepage?", "A standard audit discovers internal pages on the same website, up to the configured page limit. Pages that require a login, block the crawler, or cannot be reached may not be included."],
  ["Can I compare mobile and desktop results?", "Yes. Website Health Check supports mobile and desktop Lighthouse profiles so you can understand how your pages behave on each. These are lab measurements; actual visitor experiences can vary."],
  ["What do I do after receiving my report?", "Start with the highest-impact issues and the pages that need the most attention. After making changes, run another audit to compare results. An account keeps your audit history together, and you can save a report as a PDF from the report page."],
];

function Reveal({ children, className = "", delay = 0, ...props }) {
  const reduced = useReducedMotion();
  return <motion.div className={className} initial={{ opacity: 0, y: reduced ? 0 : 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: reduced ? 0.15 : 0.6, delay, ease }} {...props}>{children}</motion.div>;
}

function ScoreRing({ score, label, index }) {
  const reduced = useReducedMotion();
  return <div className={`ap-score ${score < 90 ? "is-warning" : ""}`}><div className="ap-score-ring"><svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="35" /><motion.circle cx="42" cy="42" r="35" className="ap-ring-fill" initial={{ pathLength: reduced ? score / 100 : 0 }} animate={{ pathLength: score / 100 }} transition={{ duration: reduced ? 0 : 1.2, delay: reduced ? 0 : 0.2 + index * 0.1, ease }} /></svg><strong>{score}</strong></div><span>{label}</span></div>;
}

function ReportPreview({ motionPaused }) {
  const [device, setDevice] = useState("desktop");
  const reduced = useReducedMotion();
  const previewRef = useRef(null);
  const inView = useInView(previewRef, { amount: 0.05 });
  const active = !reduced && !motionPaused && inView;
  const rotateX = useSpring(0, { stiffness: 130, damping: 24 });
  const rotateY = useSpring(0, { stiffness: 130, damping: 24 });
  const mobile = device === "mobile";

  useEffect(() => {
    if (!active) { rotateX.jump(0); rotateY.jump(0); }
  }, [active, rotateX, rotateY]);

  function tilt(event) {
    if (!active || event.pointerType !== "mouse") return;
    if (event.target.closest("button, a") || event.currentTarget.matches(":focus-within")) { resetTilt(); return; }
    const box = event.currentTarget.getBoundingClientRect();
    rotateX.set(Math.max(-5, Math.min(5, -(event.clientY - box.top - box.height / 2) / box.height * 9)));
    rotateY.set(Math.max(-5, Math.min(5, (event.clientX - box.left - box.width / 2) / box.width * 9)));
  }

  function resetTilt() { rotateX.set(0); rotateY.set(0); }

  return <Reveal ref={previewRef} className="ap-preview-wrap" data-motion-active={active ? "true" : "false"} delay={0.16} onPointerMove={tilt} onPointerLeave={resetTilt} onBlur={resetTilt}>
    <div className="ap-preview-glow" aria-hidden="true" />
    <div className="ap-visual-orbit" aria-hidden="true" /><div className="ap-visual-orbit ap-visual-orbit-two" aria-hidden="true" />
    <motion.div className="ap-orbit-label ap-orbit-label-top" animate={active ? { y: [0, -7, 0] } : { y: 0 }} transition={{ duration: 5.5, repeat: active ? Infinity : 0, ease: "easeInOut" }}><Monitor size={14} /><Smartphone size={11} /><span>Mobile + desktop</span></motion.div>
    <motion.div className="ap-report-shell" style={{ rotateX: active ? rotateX : 0, rotateY: active ? rotateY : 0, transformPerspective: 1200 }} animate={active ? { y: [0, -9, 0] } : { y: 0 }} transition={{ y: { duration: 7, repeat: active ? Infinity : 0, ease: "easeInOut" } }}>
    <div className="ap-report">
      <div className="ap-report-scan-light" aria-hidden="true" />
      <div className="ap-report-chrome"><div className="ap-window-dots" aria-hidden="true"><i /><i /><i /></div><span><Globe2 size={12} /> example.com</span><span className="ap-demo-label">SAMPLE REPORT</span></div>
      <div className="ap-report-content">
        <div className="ap-report-heading"><div><span className="ap-mini-label">YOUR WEBSITE, AT A GLANCE</span><h2>A little insight.<br />A lot of potential.</h2></div><div className="ap-device-switch" role="group" aria-label="Sample report device">{[["desktop", Monitor], ["mobile", Smartphone]].map(([value, Icon]) => <button type="button" key={value} aria-label={`${value} sample`} aria-pressed={device === value} className={device === value ? "active" : ""} onClick={() => setDevice(value)}>{device === value && <motion.span layoutId="report-device" transition={{ type: "spring", stiffness: 350, damping: 30 }} />}<Icon size={15} /></button>)}</div></div>
        <AnimatePresence mode="wait" initial={false}><motion.div key={device} initial={{ opacity: 0, y: reduced ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : -6 }} transition={{ duration: 0.18 }}>
          <div className="ap-scores"><ScoreRing score={mobile ? 86 : 94} label="Performance" index={0} /><ScoreRing score={98} label="Accessibility" index={1} /><ScoreRing score={96} label="Best practices" index={2} /><ScoreRing score={100} label="SEO" index={3} /></div>
          <div className="ap-vitals"><div className="ap-panel-heading"><span><Zap size={13} /> Loading experience</span><span className="ap-positive">Healthy</span></div><div className="ap-vital-grid">{[["First contentful paint", mobile ? "1.6" : "0.8", "s"], ["Largest contentful paint", mobile ? "2.3" : "1.2", "s"], ["Cumulative layout shift", "0.02", ""]].map(([label, number, unit]) => <div key={label}><span>{label}</span><strong>{number}<small>{unit}</small></strong><div className="ap-metric-track"><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: reduced ? 0 : 0.7, ease }} /></div></div>)}</div></div>
        </motion.div></AnimatePresence>
        <div className="ap-opportunities"><div className="ap-panel-heading"><span><ListChecks size={14} /> Your next opportunities</span><span>Prioritized for you</span></div><div><span className="ap-issue-icon"><Layers3 size={14} /></span><span>Serve images in next-gen formats<small>Reduce page weight and load faster</small></span><span className="ap-impact">High impact</span></div><div><span className="ap-issue-icon"><Search size={14} /></span><span>Improve page descriptions<small>Give every page a clear introduction</small></span><ArrowRight size={14} /></div></div>
        <div className="ap-report-bottom"><span><span className="ap-status-dot" /> Audit complete</span><span>Illustrative scores · Desktop & mobile</span></div>
      </div>
    </div>
    </motion.div>
    <motion.div className="ap-orbit-label ap-orbit-label-bottom" animate={active ? { y: [0, 8, 0] } : { y: 0 }} transition={{ duration: 6, repeat: active ? Infinity : 0, ease: "easeInOut", delay: 0.8 }}><Layers3 size={15} /><span>Every insight. One view.</span></motion.div>
    <motion.div className="ap-preview-note" initial={{ opacity: 0, y: reduced ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.5 }}><span><Check size={16} /></span><div>Clarity, delivered.<small>From a URL to your next best move.</small></div><Sparkles size={18} /></motion.div>
  </Reveal>;
}

export default function PublicHome() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const { user } = useAuth();
  const [url, setUrl] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [guestOpen, setGuestOpen] = useState(false);
  const [error, setError] = useState("");
  const [openFaq, setOpenFaq] = useState(0);
  const [motionPaused, setMotionPaused] = useState(false);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  const ambient = !reduced && !motionPaused;

  function illuminateCard(event) {
    if (!ambient || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--ap-card-x", `${event.clientX - box.left}px`);
    event.currentTarget.style.setProperty("--ap-card-y", `${event.clientY - box.top}px`);
  }

  useEffect(() => {
    if (!hash) return;
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [hash, reduced]);

  function startAudit(event) {
    event.preventDefault();
    setError("");
    try {
      const value = url.trim();
      const parsed = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`);
      if (!["https:", "http:"].includes(parsed.protocol) || !parsed.hostname.includes(".") || parsed.username || parsed.password) throw new Error("invalid");
      if (user) navigate(`/new-audit?url=${encodeURIComponent(parsed.href)}`);
      else { setTargetUrl(parsed.href); setGuestOpen(true); }
    } catch { setError("Enter a valid public website, such as example.com."); }
  }

  return <MotionConfig reducedMotion={motionPaused ? "always" : "user"}><div className="marketing-page ap-home ap-futuristic" data-motion-paused={motionPaused ? "true" : "false"}>
    <FuturisticBackground paused={motionPaused} />
    <motion.div className="ap-scroll-progress" style={{ scaleX: ambient ? smoothProgress : scrollYProgress }} aria-hidden="true" />
    <MarketingNav />
    <main id="main-content">
      <section className="ap-hero ap-container" id="audit" aria-labelledby="hero-title">
        <Reveal className="ap-hero-copy">
          <div className="ap-eyebrow"><span className="ap-status-dot" /> CLARITY FOR YOUR NEXT LEAP</div>
          <h1 id="hero-title"><span className="ap-hero-line"><motion.span initial={{ y: reduced ? 0 : "105%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: reduced ? 0 : 0.85, ease, delay: 0.12 }}>See beyond</motion.span></span><span className="ap-hero-line ap-hero-line-accent"><motion.span initial={{ y: reduced ? 0 : "105%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: reduced ? 0 : 0.85, ease, delay: 0.24 }}>the surface.</motion.span></span></h1>
          <p>Uncover hidden friction. Turn performance, SEO, and accessibility insights into your website’s next leap forward.</p>
          <form className="ap-audit-form" onSubmit={startAudit}>
            <label htmlFor="website-url">Your website URL</label>
            <div className="ap-url-control"><Globe2 size={19} aria-hidden="true" /><input id="website-url" name="website" value={url} onChange={(e) => { setUrl(e.target.value); if (error) setError(""); }} placeholder="Enter your website URL" required inputMode="url" autoComplete="url" aria-describedby={error ? "website-error" : "audit-note"} aria-invalid={!!error} /><motion.button className="ap-button" type="submit" whileHover={reduced ? undefined : { scale: 1.02 }} whileTap={reduced ? undefined : { scale: 0.98 }}>Get free audit <ArrowRight size={16} /></motion.button></div>
            {error && <p className="ap-form-error" id="website-error" role="alert">{error}</p>}
          </form>
          <div className="ap-hero-note" id="audit-note"><span><Check size={13} /> No credit card</span><span><Check size={13} /> Guests welcome</span><span><Check size={13} /> Lighthouse powered</span></div>
          <a href="#workflow" className="ap-how-link"><span><ArrowDown size={14} /></span> Explore what’s possible</a>
        </Reveal>
        <ReportPreview motionPaused={motionPaused} />
      </section>
      <section className="ap-capabilities" aria-label="What Website Health Check measures"><div className="ap-container"><span>ONE AUDIT. THE FULLER PICTURE.</span><div>{checks.map(({ icon: Icon, name }) => <span key={name}><Icon size={19} />{name}</span>)}</div></div></section>
      <section className="ap-section ap-container" id="features" aria-labelledby="features-title">
        <Reveal className="ap-section-intro"><div><span className="ap-section-kicker">LESS GUESSWORK. MORE PROGRESS.</span><h2 id="features-title">Find the friction.<br /><span>Unlock the possibility.</span></h2></div><p>A score is a starting point. Get the context behind it, the pages affected, and a clearer idea of what to tackle next.</p></Reveal>
        <div className="ap-check-grid">{checks.map(({ icon: Icon, name, title, text, detail }, i) => <Reveal key={name} delay={(i % 2) * 0.07} className="ap-check-card" onPointerMove={illuminateCard} whileHover={ambient ? { y: -6 } : undefined}><div className="ap-check-top"><span className="ap-check-icon"><Icon size={22} /></span><span className="ap-check-index">0{i + 1} / {name}</span></div><h3>{title}</h3><p>{text}</p><span className="ap-check-detail">{detail}<ArrowRight size={14} /></span></Reveal>)}</div>
      </section>
      <section className="ap-workflow-section" id="workflow" aria-labelledby="workflow-title"><div className="ap-container ap-section">
        <Reveal className="ap-centered-heading"><span className="ap-section-kicker">FROM URL TO UNDERSTANDING</span><h2 id="workflow-title">Three steps.<br className="ap-mobile-break" /> One smarter next move.</h2><p>No setup, no technical deep dive. Just a clearer view of your website.</p></Reveal>
        <div className="ap-workflow-grid"><motion.div className="ap-workflow-beam" aria-hidden="true" initial={{ scaleX: reduced ? 1 : 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: reduced ? 0 : 1.4, ease }} />{[[Globe2, "Drop in your URL", "Start with any public website. We’ll discover its internal pages, within the audit’s page limit."], [Sparkles, "Let the details surface", "Lighthouse measures performance, SEO, accessibility, and best practices across your pages."], [Target, "Make your next move", "Explore the report, prioritize the issues, and turn the findings into a practical improvement plan."]].map(([Icon, title, text], i) => <Reveal key={title} className="ap-workflow-step" delay={i * 0.08}><div className="ap-step-top"><span>0{i + 1}</span><div><Icon size={24} /></div>{i < 2 && <ArrowRight className="ap-step-arrow" size={22} />}</div><h3>{title}</h3><p>{text}</p></Reveal>)}</div>
        <Reveal className="ap-workflow-note"><ShieldCheck size={18} /><p>Your website stays yours. We check publicly available pages, with no plugin or code installation.</p><a href="#audit">Let’s take a look <ArrowRight size={15} /></a></Reveal>
      </div></section>
      <section className="ap-section ap-container ap-audience" aria-labelledby="audience-title"><Reveal><span className="ap-section-kicker">BUILT FOR YOUR NEXT CHAPTER</span><h2 id="audience-title">For the people<br />behind the website.</h2><p>Whether you build it, grow it, or run it, a little clarity goes a long way.</p><a href="#audit" className="ap-text-link">Find your starting point <ArrowRight size={16} /></a></Reveal><div>{[["01", "For business owners", "Understand where your website needs attention, without getting lost in technical detail."], ["02", "For developers", "Go from page-level measurements to specific issues, then validate the changes you ship."], ["03", "For marketers & agencies", "Bring technical SEO and loading performance into the conversation, backed by a report you can share."]].map(([n, title, text], i) => <Reveal key={n} className="ap-audience-row" delay={i * 0.06}><span>{n}</span><div><h3>{title}</h3><p>{text}</p></div><ArrowRight size={18} /></Reveal>)}</div></section>
      <section className="ap-section ap-container ap-faq" aria-labelledby="faq-title"><Reveal><span className="ap-section-kicker">A LITTLE MORE CLARITY</span><h2 id="faq-title">Good questions.<br />Clear answers.</h2><p>Here’s what to expect from your first audit.</p></Reveal><div className="ap-faq-list">{faqs.map(([question, answer], i) => <div className={`ap-faq-item ${openFaq === i ? "is-open" : ""}`} key={question}><h3><button type="button" aria-expanded={openFaq === i} aria-controls={`faq-answer-${i}`} id={`faq-question-${i}`} onClick={() => setOpenFaq(openFaq === i ? null : i)}>{question}<ChevronDown size={18} /></button></h3><AnimatePresence initial={false}>{openFaq === i && <motion.div id={`faq-answer-${i}`} role="region" aria-labelledby={`faq-question-${i}`} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduced ? 0 : 0.25, ease }}><p>{answer}</p></motion.div>}</AnimatePresence></div>)}</div></section>
      <section className="ap-container ap-bottom-cta"><Reveal><span className="ap-section-kicker">YOUR NEXT IMPROVEMENT IS WAITING</span><h2>Great websites<br />keep getting <span>better.</span></h2><p>Find out what yours can do next.</p><a href="#audit" className="ap-button">Get your free website audit <ArrowRight size={17} /></a><small>No credit card. Just a clearer picture.</small></Reveal><div aria-hidden="true" className="ap-cta-orbit ap-cta-orbit-one" /><div aria-hidden="true" className="ap-cta-orbit ap-cta-orbit-two" /></section>
    </main>
    <MarketingFooter />
    {!reduced && <button type="button" className="ap-motion-toggle" aria-pressed={motionPaused} aria-label={motionPaused ? "Resume background animation" : "Pause background animation"} onClick={() => setMotionPaused((value) => !value)}>{motionPaused ? <Play size={13} /> : <Pause size={13} />}<span>{motionPaused ? "Resume motion" : "Pause motion"}</span></button>}
    <AnimatePresence>{guestOpen && <GuestAuditDialog url={targetUrl} onClose={() => setGuestOpen(false)} />}</AnimatePresence>
  </div></MotionConfig>;
}
