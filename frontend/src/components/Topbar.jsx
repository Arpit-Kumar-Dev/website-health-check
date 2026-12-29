import BlogBell from "./BlogBell";
import UserMenu from "./UserMenu";

export default function Topbar({ title, subtitle, action }) {
  return (
    <header className="topbar">
      <div className="topbar-copy">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="topbar-actions">
        {action}
        <BlogBell />
        <UserMenu />
      </div>
    </header>
  );
}
