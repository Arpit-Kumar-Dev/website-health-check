import { Link } from "react-router-dom";
import { LayoutDashboard } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function DashboardLink() {
  const { user } = useAuth();
  if (!user) return null;
  const to = user.role === "admin" ? "/admin" : "/dashboard";
  return (
    <Link to={to} className="nav-dash" aria-label="Dashboard">
      <LayoutDashboard size={16} />
      Dashboard
    </Link>
  );
}
