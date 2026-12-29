import { NavLink } from "react-router-dom";
import { FileSearch, History, LayoutDashboard, Sparkles, Users, Rss, Crown, Inbox } from "lucide-react";

const userLinks = [
  ["/", "Home", Sparkles],
  ["/dashboard", "Dashboard", LayoutDashboard],
  ["/new-audit", "New Audit", FileSearch],
  ["/history", "Reports", History],
];
const adminLinks = [
  ["/admin", "Overview", LayoutDashboard],
  ["/admin/audits", "Audits", FileSearch],
  ["/admin/users", "Users", Users],
  ["/admin/blogs", "Blog", Rss],
  ["/admin/plans", "Plans", Crown],
  ["/admin/queries", "Queries", Inbox],
];

export default function BottomNav({ admin = false }) {
  const links = admin ? adminLinks : userLinks;
  return (
    <div className="bottom-nav">
      {links.map(([to, label, Icon]) => (
        <NavLink key={to} to={to} end={to === "/" || to === "/dashboard" || to === "/admin"}>
          {({ isActive }) => (
            <>
              <Icon size={14} />
              <span className={isActive ? "active-label" : ""}>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </div>
  );
}
