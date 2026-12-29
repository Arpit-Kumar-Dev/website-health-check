import { useEffect, useId, useRef } from "react";
import { useReducedMotion } from "motion/react";
import "../styles/futuristic-background.css";

const circuitPaths = [
  "M0 220H102L140 258V370L178 408H290",
  "M0 242H84L119 277V390L160 431H250",
  "M0 575H82L126 531H215L253 493H316",
  "M1600 194H1488L1446 236V342L1410 378H1312",
  "M1600 217H1507L1470 254V361L1432 399H1340",
  "M1600 594H1525L1486 555H1395L1353 513H1290",
  "M230 790V752L270 712H470L510 752H655",
  "M970 796H1090L1134 752H1270L1310 712V662",
];

function AnalysisSignals({ gradientId }) {
  return <>
    <svg className="ap-future-circuits" viewBox="0 0 1600 1000" preserveAspectRatio="none" fill="none">
      <g className="ap-circuit-traces">{circuitPaths.map((path) => <path key={path} d={path} />)}</g>
      <g className="ap-circuit-pulses">{circuitPaths.map((path, index) => <path key={path} d={path} pathLength="100" style={{ animationDelay: `${-index * 1.7}s`, animationDuration: `${9 + index % 3 * 2}s` }} />)}</g>
      <g className="ap-circuit-terminals">{[[290, 408], [250, 431], [316, 493], [1312, 378], [1340, 399], [1290, 513], [655, 752], [970, 796]].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" />)}</g>
      <g className="ap-circuit-processor" transform="translate(98 445)">
        <rect x="-22" y="-22" width="44" height="44" rx="6" /><rect x="-13" y="-13" width="26" height="26" rx="3" />
        <path d="M-12-22V-32M0-22V-32M12-22V-32M-12 22V32M0 22V32M12 22V32M-22-12H-32M-22 0H-32M-22 12H-32M22-12H32M22 0H32M22 12H32" />
      </g>
      <g className="ap-circuit-processor" transform="translate(1515 445)">
        <rect x="-22" y="-22" width="44" height="44" rx="6" /><rect x="-13" y="-13" width="26" height="26" rx="3" />
        <path d="M-12-22V-32M0-22V-32M12-22V-32M-12 22V32M0 22V32M12 22V32M-22-12H-32M-22 0H-32M-22 12H-32M22-12H32M22 0H32M22 12H32" />
      </g>
    </svg>
    <div className="ap-analysis-signal ap-analysis-wave">
      <div className="ap-analysis-caption"><span>PERFORMANCE SIGNAL</span><i /><i /><i /></div>
      <svg viewBox="0 0 340 112" fill="none">
        <defs><linearGradient id={`${gradientId}-signal`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#48cce8" stopOpacity=".17" /><stop offset="1" stopColor="#48cce8" stopOpacity="0" /></linearGradient></defs>
        <path className="ap-analysis-grid" d="M0 26H340M0 56H340M0 86H340M34 8V104M102 8V104M170 8V104M238 8V104M306 8V104" />
        <path d="M0 81L25 81L39 69L55 76L71 48L88 62L113 57L134 66L158 36L177 45L199 26L221 42L246 28L266 35L285 17L306 24L323 12L340 17V112H0Z" fill={`url(#${gradientId}-signal)`} />
        <path className="ap-analysis-line" d="M0 81L25 81L39 69L55 76L71 48L88 62L113 57L134 66L158 36L177 45L199 26L221 42L246 28L266 35L285 17L306 24L323 12L340 17" />
        <path className="ap-analysis-line ap-analysis-line-pulse" pathLength="100" d="M0 81L25 81L39 69L55 76L71 48L88 62L113 57L134 66L158 36L177 45L199 26L221 42L246 28L266 35L285 17L306 24L323 12L340 17" />
        <path className="ap-analysis-scan" d="M0 7V105" />
      </svg>
    </div>
    <div className="ap-analysis-signal ap-analysis-bars">
      <div className="ap-analysis-caption"><span>PAGE ANALYSIS</span><i /><i /><i /></div>
      <svg viewBox="0 0 220 104" fill="none">
        <path className="ap-analysis-grid" d="M0 24H220M0 54H220M0 84H220" />
        {[38, 53, 44, 66, 57, 76, 64, 83, 73, 92].map((height, index) => <rect key={index} className="ap-analysis-bar" x={index * 22 + 4} y={100 - height} width="10" height={height} rx="2" style={{ animationDelay: `${-index * .42}s`, animationDuration: `${3 + index % 3}s` }} />)}
        <path className="ap-analysis-baseline" d="M0 101H220" />
      </svg>
    </div>
  </>;
}

// Decorative ambient scene. The canvas is capped at 30 fps and sleeps as soon
// as the hero leaves the viewport, the tab is hidden, or motion is paused.
export default function FuturisticBackground({ paused = false }) {
  const scene = useRef(null);
  const hero = useRef(null);
  const canvas = useRef(null);
  const reduced = useReducedMotion();
  const gradientId = `ap-aurora-${useId().replace(/:/g, "")}`;

  useEffect(() => {
    const page = scene.current?.parentElement;
    const foreground = page?.querySelector(".ap-hero");
    if (!foreground) return undefined;

    function fitScene() {
      const height = foreground.getBoundingClientRect().bottom - page.getBoundingClientRect().top;
      scene.current?.style.setProperty("--ap-scene-height", `${Math.ceil(height)}px`);
    }

    const observer = new ResizeObserver(fitScene);
    observer.observe(foreground);
    fitScene();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return undefined;

    let width = 0;
    let height = 0;
    let frame = 0;
    let lastFrame = 0;
    let elapsed = 0;
    let visible = true;
    let pointer = { x: 0, y: 0 };
    let seed = 7492;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const particles = Array.from({ length: 48 }, () => ({
      x: random(), y: random(), radius: 0.6 + random() * 1.15,
      phase: random() * Math.PI * 2, speed: 0.15 + random() * 0.3,
    }));
    const canAnimate = () => !paused && !reduced && visible && !document.hidden;

    function draw(time = 0) {
      context.clearRect(0, 0, width, height);
      const positions = particles.map((particle) => ({
        x: particle.x * width + Math.sin(time * particle.speed + particle.phase) * 15 + pointer.x * 7,
        y: particle.y * height + Math.cos(time * particle.speed + particle.phase) * 12 + pointer.y * 7,
      }));
      const connectionDistance = Math.min(150, width * 0.14);
      for (let i = 0; i < positions.length; i += 1) {
        const point = positions[i];
        for (let j = i + 1; j < positions.length; j += 1) {
          const next = positions[j];
          const distance = Math.hypot(point.x - next.x, point.y - next.y);
          if (distance < connectionDistance) {
            context.strokeStyle = `rgba(67, 179, 236, ${(1 - distance / connectionDistance) * 0.19})`;
            context.lineWidth = 0.55;
            context.beginPath();
            context.moveTo(point.x, point.y);
            context.lineTo(next.x, next.y);
            context.stroke();
          }
        }
        const alpha = 0.3 + (Math.sin(time * 0.65 + particles[i].phase) + 1) * 0.22;
        context.fillStyle = `rgba(151, 224, 255, ${alpha})`;
        context.beginPath();
        context.arc(point.x, point.y, particles[i].radius, 0, Math.PI * 2);
        context.fill();
      }
    }

    function tick(timestamp) {
      if (!canAnimate()) { frame = 0; return; }
      if (timestamp - lastFrame >= 1000 / 30) {
        // Keep the scene continuous when returning to the tab.
        elapsed += Math.min((timestamp - lastFrame) / 1000, 0.05);
        lastFrame = timestamp;
        draw(elapsed);
      }
      frame = requestAnimationFrame(tick);
    }

    function syncActivity() {
      const active = canAnimate();
      if (scene.current) scene.current.dataset.ambientActive = String(active);
      if (active && !frame) {
        lastFrame = performance.now();
        frame = requestAnimationFrame(tick);
      } else if (!active && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }

    function resize() {
      const rect = element.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(elapsed);
    }

    function movePointer(event) {
      if (!canAnimate()) return;
      pointer = {
        x: (event.clientX / Math.max(width, 1) - 0.5) * 2,
        y: (event.clientY / Math.max(height, 1) - 0.5) * 2,
      };
    }

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(element);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncActivity();
    }, { threshold: 0 });
    if (hero.current) intersectionObserver.observe(hero.current);
    const precisePointer = window.matchMedia("(pointer: fine)").matches;
    if (precisePointer && !reduced && !paused) window.addEventListener("pointermove", movePointer, { passive: true });
    document.addEventListener("visibilitychange", syncActivity);
    resize();
    syncActivity();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", syncActivity);
      window.removeEventListener("pointermove", movePointer);
    };
  }, [paused, reduced]);

  return <div ref={scene} className={`ap-future-background${paused || reduced ? " is-still" : ""}`} aria-hidden="true" data-ambient-active="true">
    <div className="ap-future-deepfield" />
    <div ref={hero} className="ap-future-hero">
      <div className="ap-future-nebula ap-future-nebula-cyan" />
      <div className="ap-future-nebula ap-future-nebula-violet" />
      <canvas className="ap-future-stars" ref={canvas} />
      <AnalysisSignals gradientId={gradientId} />
      <svg className="ap-future-aurora" viewBox="0 0 1600 1000" preserveAspectRatio="none" fill="none">
        <defs><linearGradient id={gradientId} x1="200" y1="800" x2="1500" y2="50" gradientUnits="userSpaceOnUse"><stop stopColor="#1277f9" stopOpacity="0" /><stop offset=".4" stopColor="#1878fb" /><stop offset=".72" stopColor="#20e5f2" /><stop offset="1" stopColor="#a18aff" stopOpacity=".15" /></linearGradient></defs>
        <g stroke={`url(#${gradientId})`}>
          <path d="M-180 850C230 790 430 400 790 370S1200 560 1790 70" strokeWidth="62" opacity=".035" />
          <path d="M-180 850C230 790 430 400 790 370S1200 560 1790 70" strokeWidth="1.2" opacity=".46" />
          <path d="M-180 870C230 810 435 418 790 390S1210 585 1790 95" strokeWidth=".8" opacity=".23" />
          <path d="M320-100C430 330 1100 150 1210 455S1360 850 1780 800" strokeWidth="1" opacity=".3" />
          <path d="M320-90C440 350 1120 180 1230 470S1380 870 1780 820" strokeWidth=".5" opacity=".23" />
        </g>
      </svg>
      <div className="ap-future-engine">
        <div className="ap-future-core" />
        <div className="ap-future-orbit ap-future-orbit-one"><div className="ap-future-orbit-track"><i /></div></div>
        <div className="ap-future-orbit ap-future-orbit-two"><div className="ap-future-orbit-track"><i /></div></div>
        <div className="ap-future-orbit ap-future-orbit-three"><div className="ap-future-orbit-track"><i /></div></div>
        <div className="ap-future-orbit ap-future-orbit-four"><div className="ap-future-orbit-track"><i /></div></div>
        <div className="ap-future-reticle ap-future-reticle-one" /><div className="ap-future-reticle ap-future-reticle-two" />
      </div>
      <div className="ap-future-horizon" />
      <div className="ap-future-floor"><div className="ap-future-grid"><div /></div></div>
      <div className="ap-future-vignette" />
    </div>
  </div>;
}
