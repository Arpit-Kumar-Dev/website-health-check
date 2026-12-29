import Sidebar from "./Sidebar";
import BottomNav from "./BottomNav";

export default function AppShell({ children, admin = false }) {
  return <div className="app-shell"><Sidebar admin={admin} /><main className="main-content">{children}</main><BottomNav admin={admin} /></div>;
}
