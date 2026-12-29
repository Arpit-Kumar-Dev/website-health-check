import { Link } from "react-router-dom";
import Brand from "./Brand";
import { useAuth } from "../context/AuthContext";

/** Lightweight chrome for guest progress/results — no dashboard sidebar. */
export default function PublicShell({ children, bare = false }) {
  const { user } = useAuth();
  return (
    <div className="public-shell">
      {!bare && (
        <header className="public-shell-nav page-container">
          <Brand />
          <div className="public-shell-links">
            <Link to="/">Home</Link>
            {user ? (
              <Link to={user.role === "admin" ? "/admin" : "/dashboard"} className="btn primary small">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="text-link">Sign in</Link>
                <Link to="/register" className="btn primary small">Create account</Link>
              </>
            )}
          </div>
        </header>
      )}
      <main className="public-shell-main page-container">{children}</main>
    </div>
  );
}
