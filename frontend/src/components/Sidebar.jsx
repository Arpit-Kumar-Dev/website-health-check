import { NavLink, useLocation } from "react-router-dom";
import { FileSearch, History, LayoutDashboard, ShieldCheck, Users, Rss, Crown, Inbox } from "lucide-react";
import Brand from "./Brand";

const userLinks = [
  ["/dashboard", "Dashboard", LayoutDashboard],
  ["/new-audit", "New Audit", FileSearch],
  ["/history", "Reports", History],
];

const adminLinks = [
  ["/admin", "Overview", LayoutDashboard],
  ["/admin/audits", "All Audits", FileSearch],
  ["/admin/users", "Users", Users],
  ["/admin/blogs", "Blog CMS", Rss],
  ["/admin/plans", "Subscriptions", Crown],
  ["/admin/queries", "Queries", Inbox],
];

export default function Sidebar({ admin = false }) {
  const location = useLocation();
  const links = admin ? adminLinks : userLinks;
  return (
    <aside className="sidebar">
      <div className="sidebar-brand"><Brand /></div>
      <nav className="side-nav">
        {links.map(([to, label, Icon]) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/dashboard" || to === "/admin"}
            className={({ isActive }) => `side-link ${isActive ? "active" : ""}`}
          >
            <Icon size={16} /> <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-spacer" />
      {location.pathname.startsWith("/admin") && (
        <div className="admin-strip"><ShieldCheck size={13} /> Admin mode</div>
      )}
    </aside>
  );
}
