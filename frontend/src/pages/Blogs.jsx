import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Clock3, Rss, Search, Tag } from "lucide-react";
import AppShell from "../components/AppShell";
import Topbar from "../components/Topbar";
import { api, getErrorMessage } from "../api/client";
import { formatDate } from "../utils/format";

export default function Blogs() {
  const [posts, setPosts] = useState([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "24" });
      if (q) params.set("search", q);
      if (category) params.set("category", category);
      const [list, cats] = await Promise.all([
        api.get(`/api/blogs?${params}`),
        api.get("/api/blogs/categories"),
      ]);
      setPosts(list.data.posts || []);
      setCategories(cats.data.categories || []);
    } catch (e) {
      setError(getErrorMessage(e, "Unable to load blogs"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [category]);

  return (
    <AppShell>
      <Topbar title="Blog" subtitle="Published guides and product notes from Website Health Check." />
      <div className="content-wrap">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load()}
              placeholder="Search posts…"
            />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="filter-select">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.category} value={c.category}>{c.category} ({c.count})</option>
            ))}
          </select>
          <button type="button" className="btn ghost small" onClick={load}>Search</button>
        </div>

        {error && <div className="error-box">{error}</div>}
        {loading && <div className="loading-surface"><div className="spinner" /></div>}

        {!loading && (
          <div className="blog-grid">
            {posts.map((p) => (
              <Link to={`/blogs/${p.slug}`} className="blog-card-public" key={p.id}>
                <div className="blog-card-cover" style={p.cover_image_url ? { backgroundImage: `url(${p.cover_image_url})` } : undefined}>
                  {!p.cover_image_url && <Rss size={22} />}
                </div>
                <div className="blog-card-body">
                  <div className="blog-card-meta">
                    {p.category && <span className="blog-pill"><Tag size={11} /> {p.category}</span>}
                    <span className="muted"><Clock3 size={11} /> {p.reading_time_min || 1} min · {formatDate(p.published_at)}</span>
                  </div>
                  <h3>{p.title}</h3>
                  <p>{p.excerpt || "Read the full article."}</p>
                  <span className="panel-link">Read more <ArrowRight size={13} /></span>
                </div>
              </Link>
            ))}
          </div>
        )}
        {!loading && !posts.length && <div className="empty-box">No published posts yet.</div>}
      </div>
    </AppShell>
  );
}
