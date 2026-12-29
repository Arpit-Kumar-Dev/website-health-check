import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function UserMenu() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (open && refreshUser) refreshUser();
  }, [open]);

  useEffect(() => {
    function onDoc(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  if (!user) return null;

  const initials = (user.username || user.email || "U").slice(0, 2).toUpperCase();
  const rawPlan = (user.plan?.name || "").trim();
  const isFreePlan = !rawPlan || /^free$/i.test(rawPlan);
  // Never show "Free" under the profile chip for users or admins.
  const chipLabel = isAdmin ? "Admin" : (!isFreePlan ? rawPlan : null);

  return (
    <div className="user-menu" ref={ref}>
      <button type="button" className="user-chip user-chip-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <div className="avatar">{initials}</div>
        <div>
          <strong>{user.username || user.email?.split("@")[0]}</strong>
          {chipLabel && <small>{chipLabel}</small>}
        </div>
        <ChevronDown size={14} className={open ? "chev open" : "chev"} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="user-menu-pop"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            <div className="user-menu-head">
              <div className="avatar lg">{initials}</div>
              <div>
                <strong>{user.username || "User"}</strong>
                <small>{user.email}</small>
              </div>
            </div>

            {!isAdmin && (
              <>
                <div className="user-menu-stats">
                  <div>
                    <span>Audits created</span>
                    <strong>{user.audit_count ?? 0}</strong>
                  </div>
                  <div>
                    <span>Chances left</span>
                    <strong>{user.audits_remaining == null ? "∞" : user.audits_remaining}</strong>
                  </div>
                </div>
                {user.audit_limit != null && (
                  <div className="user-menu-meter">
                    <div className="user-menu-meter-track">
                      <span style={{ width: `${Math.min(100, ((user.audit_count || 0) / user.audit_limit) * 100)}%` }} />
                    </div>
                    <small>{isFreePlan ? `${user.audit_limit} audits` : `${rawPlan} · ${user.audit_limit} audits`}</small>
                  </div>
                )}
              </>
            )}

            <button type="button" className="user-menu-item danger" onClick={() => { logout(); navigate("/"); }}>
              <LogOut size={15} /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
