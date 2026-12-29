import { Routes, Route, Navigate, useParams } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicHome from "./pages/PublicHome";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import NewAudit from "./pages/NewAudit";
import AuditProgress from "./pages/AuditProgress";
import AuditResults from "./pages/AuditResults";
import PageDetail from "./pages/PageDetail";
import History from "./pages/History";
import AdminDashboard from "./pages/AdminDashboard";
import AdminUsers from "./pages/AdminUsers";
import AdminAudits from "./pages/AdminAudits";
import AdminAuditDetail from "./pages/AdminAuditDetail";
import AdminBlogs from "./pages/AdminBlogs";
import AdminPlans from "./pages/AdminPlans";
import Pricing from "./pages/Pricing";
import Vlogs from "./pages/Vlogs";
import BlogPostPage from "./pages/BlogPostPage";
import AdminQueries from "./pages/AdminQueries";
import GuestReport from "./pages/GuestReport";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";

function BlogSlugRedirect() {
  const { slug } = useParams();
  return <Navigate to={`/blogs/${slug}`} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicHome />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/progress/:id" element={<AuditProgress />} />
      <Route path="/results/:id" element={<AuditResults />} />
      <Route path="/results/:id/pages/:pageId" element={<PageDetail />} />

      <Route path="/contact" element={<Contact />} />
      <Route path="/blogs" element={<Vlogs />} />
      <Route path="/blogs/:slug" element={<BlogPostPage />} />
      <Route path="/vlogs" element={<Navigate to="/blogs" replace />} />
      <Route path="/vlogs/:slug" element={<BlogSlugRedirect />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/new-audit" element={<NewAudit />} />
        <Route path="/history" element={<History />} />
        <Route path="/pricing" element={<Pricing />} />
      </Route>

      <Route element={<ProtectedRoute admin />}>
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/audits" element={<AdminAudits />} />
        <Route path="/admin/audits/:id" element={<AdminAuditDetail />} />
        <Route path="/admin/users" element={<AdminUsers />} />
        <Route path="/admin/blogs" element={<AdminBlogs />} />
        <Route path="/admin/plans" element={<AdminPlans />} />
        <Route path="/admin/queries" element={<AdminQueries />} />
      </Route>

      <Route path="/analytics" element={<Navigate to="/dashboard" replace />} />
      <Route path="/scheduled" element={<Navigate to="/dashboard" replace />} />
      <Route path="/integrations" element={<Navigate to="/dashboard" replace />} />
      <Route path="/settings" element={<Navigate to="/dashboard" replace />} />
      <Route path="/admin/system" element={<Navigate to="/admin" replace />} />
      <Route path="/report/:token" element={<GuestReport />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
