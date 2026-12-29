import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import Brand from "./Brand";
import DashboardLink from "./DashboardLink";
import UserMenu from "./UserMenu";
import { useAuth } from "../context/AuthContext";
import "../styles/marketing-nav.css";

const LINKS = [
  { label: "Home", to: "/" },
  { label: "Features", to: "/#features" },
  { label: "How it works", to: "/#workflow" },
  { label: "Blog", to: "/blogs" },
  { label: "Contact", to: "/contact" },
];

export default function MarketingNav() {
  const { user } = useAuth();
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const headerRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }
    function onPointerDown(event) {
      if (!headerRef.current?.contains(event.target)) setOpen(false);
    }
    const desktop = window.matchMedia("(min-width: 981px)");
    function onBreakpoint(event) {
      if (event.matches) setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    desktop.addEventListener("change", onBreakpoint);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      desktop.removeEventListener("change", onBreakpoint);
    };
  }, [open]);

  function isCurrent(to) {
    if (to.startsWith("/#")) return location.pathname === "/" && location.hash === to.slice(1);
    if (to === "/") return location.pathname === "/" && !["#features", "#workflow"].includes(location.hash);
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  }

  function navigationLinks() {
    return LINKS.map(({ label, to }) => (
      <Link
        key={to}
        to={to}
        className={`site-nav-link${isCurrent(to) ? " is-current" : ""}`}
        aria-current={isCurrent(to) ? (to.includes("#") ? "location" : "page") : undefined}
        onClick={() => setOpen(false)}
      >
        {label}
        <span className="site-nav-dash" aria-hidden="true" />
      </Link>
    ));
  }

  return (
    <header className="site-header" ref={headerRef}>
      <div className="site-nav-inner">
        <Brand />
        <nav className="site-desktop-nav" aria-label="Main navigation">
          {navigationLinks()}
        </nav>
        <div className="site-nav-actions">
          {user ? <><DashboardLink /><UserMenu /></> : (
            <>
              <Link className="site-signin" to="/login">Sign in</Link>
              <Link className="site-audit-link" to="/#audit">Get free audit <ArrowUpRight size={16} /></Link>
            </>
          )}
        </div>
        <button
          ref={toggleRef}
          type="button"
          className="site-menu-toggle"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        >
          {open ? <X size={23} /> : <Menu size={23} />}
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            id={menuId}
            className="site-mobile-nav"
            aria-label="Mobile navigation"
            initial={reducedMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="site-mobile-nav-content">
              {navigationLinks()}
              {!user && (
                <div className="site-mobile-actions">
                  <Link className="site-signin" to="/login" onClick={() => setOpen(false)}>Sign in</Link>
                  <Link className="site-audit-link" to="/#audit" onClick={() => setOpen(false)}>Get free audit <ArrowUpRight size={16} /></Link>
                </div>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
