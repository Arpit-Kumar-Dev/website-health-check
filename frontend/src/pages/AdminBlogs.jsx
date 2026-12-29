import { useEffect, useState } from "react";
import { ArrowLeft, Plus, Save, Trash2, Edit3 } from "lucide-react";
import AppShell from "../components/AppShell";
import Topbar from "../components/Topbar";
import StatusBadge from "../components/StatusBadge";
import RichTextEditor from "../components/RichTextEditor";
import LabelPicker from "../components/LabelPicker";
import { api, getErrorMessage } from "../api/client";
import { formatDate } from "../utils/format";

const blank = {
  title: "",
  excerpt: "",
  content: "",
  category: "",
  tags: [],
  cover_image_url: "",
  meta_title: "",
  meta_description: "",
  status: "draft",
  is_featured: false,
};

export default function AdminBlogs() {
  const [posts, setPosts] = useState([]);
  const [editing, setEditing] = useState(null);
  const [tagInput, setTagInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ totalPages: 1, total: 0, page: 1 });
  const [library, setLibrary] = useState({ categories: [], tags: [] });

  async function load(nextPage = page) {
    try {
      const r = await api.get(`/api/admin/blogs?limit=10&page=${nextPage}`);
      setPosts(r.data.posts || []);
      setPagination(r.data.pagination || { page: nextPage, totalPages: 1, total: 0 });
      setPage(nextPage);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  useEffect(() => { load(1); }, []);

  const draftKey = (id) => (id ? `auditpro.blog.${id}` : "auditpro.blog.new");

  function readDraft(id) {
    try {
      const raw = localStorage.getItem(draftKey(id));
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  useEffect(() => {
    if (!editing) return undefined;
    const handle = setTimeout(() => {
      localStorage.setItem(draftKey(editing.id), JSON.stringify({ ...editing, savedAt: Date.now() }));
    }, 250);
    return () => clearTimeout(handle);
  }, [editing]);

  async function loadLibrary() {
    try {
      const r = await api.get("/api/admin/blogs/labels");
      setLibrary({ categories: r.data.categories || [], tags: r.data.tags || [] });
    } catch {
      /* library is optional until the first save */
    }
  }

  function shapePost(src) {
    const categories = Array.isArray(src.categories)
      ? src.categories
      : String(src.category || "").split(",").map((c) => c.trim()).filter(Boolean);
    return {
      ...blank,
      ...src,
      categories,
      tags: Array.isArray(src.tags) ? src.tags : [],
      cover_image_url: src.cover_image_url || "",
      meta_title: src.meta_title || "",
      meta_description: src.meta_description || "",
      content: src.content || "",
      excerpt: src.excerpt || "",
      is_featured: Boolean(src.is_featured),
    };
  }

  function openCreate() {
    setError("");
    setTagInput("");
    setCategoryInput("");
    const draft = readDraft();
    setEditing(draft && (draft.title || draft.content || draft.excerpt) ? shapePost(draft) : { ...blank, categories: [] });
    loadLibrary();
  }

  async function openEdit(p) {
    setError("");
    setTagInput("");
    setCategoryInput("");
    try {
      const r = await api.get(`/api/admin/blogs/${p.id}`);
      const post = r.data;
      const draft = readDraft(p.id);
      const serverTime = new Date(post.updated_at || post.created_at || 0).getTime();
      const useDraft = draft && draft.content && draft.savedAt > serverTime;
      setEditing(shapePost(useDraft ? { ...post, ...draft, id: post.id } : post));
      loadLibrary();
    } catch (e) {
      setError(getErrorMessage(e, "Could not open this post"));
    }
  }

  function update(k, v) {
    setEditing((x) => ({ ...x, [k]: v }));
  }

  function addTag(name) {
    const t = String(name ?? tagInput).trim();
    if (!t) return;
    setEditing((x) => ({ ...x, tags: [...new Set([...(x.tags || []), t])] }));
    setLibrary((lib) => ({ ...lib, tags: [...new Set([...(lib.tags || []), t])] }));
    setTagInput("");
    api.post("/api/admin/blogs/labels", { kind: "tag", name: t }).catch(() => {});
  }

  function toggleTag(tag) {
    setEditing((x) => {
      const has = (x.tags || []).includes(tag);
      return { ...x, tags: has ? x.tags.filter((t) => t !== tag) : [...(x.tags || []), tag] };
    });
  }

  function removeTag(tag) {
    setEditing((x) => ({ ...x, tags: (x.tags || []).filter((t) => t !== tag) }));
  }

  function addCategory(name) {
    const c = String(name ?? categoryInput).trim();
    if (!c) return;
    setEditing((x) => ({ ...x, categories: [...new Set([...(x.categories || []), c])] }));
    setLibrary((lib) => ({ ...lib, categories: [...new Set([...(lib.categories || []), c])] }));
    setCategoryInput("");
    api.post("/api/admin/blogs/labels", { kind: "category", name: c }).catch(() => {});
  }

  function toggleCategory(cat) {
    setEditing((x) => {
      const has = (x.categories || []).includes(cat);
      return { ...x, categories: has ? x.categories.filter((c) => c !== cat) : [...(x.categories || []), cat] };
    });
  }

  async function forgetLabel(kind, name) {
    if (!window.confirm(`Remove the saved ${kind} “${name}”? It will also come off posts that use it.`)) return;
    try {
      await api.delete("/api/admin/blogs/labels", { params: { kind, name } });
      setLibrary((lib) => ({
        ...lib,
        categories: kind === "category" ? lib.categories.filter((c) => c !== name) : lib.categories,
        tags: kind === "tag" ? lib.tags.filter((t) => t !== name) : lib.tags,
      }));
      if (kind === "category") removeCategory(name);
      else removeTag(name);
      load(page);
    } catch (e) {
      setError(getErrorMessage(e, "Could not remove that label"));
    }
  }
  function removeCategory(cat) {
    setEditing((x) => ({ ...x, categories: (x.categories || []).filter((c) => c !== cat) }));
  }

  const excerptLen = (editing?.excerpt || "").length;
  const metaTitleLen = (editing?.meta_title || "").length;
  const metaDescLen = (editing?.meta_description || "").length;

  async function save() {
    if (!editing.title?.trim() || !(editing.content || "").replace(/<[^>]+>/g, "").trim()) {
      setError("Blog title and content are required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const payload = {
        title: editing.title,
        excerpt: editing.excerpt,
        content: editing.content,
        category: (editing.categories || []).join(", ") || null,
        tags: editing.tags,
        cover_image_url: editing.cover_image_url || null,
        meta_title: editing.meta_title || null,
        meta_description: editing.meta_description || null,
        status: editing.status,
        is_featured: Boolean(editing.is_featured),
      };
      if (editing.id) await api.put(`/api/admin/blogs/${editing.id}`, payload);
      else await api.post("/api/admin/blogs", payload);
      localStorage.removeItem(draftKey(editing.id));
      setEditing(null);
      await load(page);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function del(id) {
    if (!window.confirm("Delete this post?")) return;
    await api.delete(`/api/admin/blogs/${id}`);
    load(page);
  }

  if (editing) {
    return (
      <AppShell admin>
        <div className="blog-editor-page">
          <button type="button" className="back-link" onClick={() => setEditing(null)}>
            <ArrowLeft size={14} /> Back to Blogs
          </button>
          <h1 className="blog-editor-title">{editing.id ? "Edit Blog" : "Create New Blog"}</h1>
          {error && <div className="error-box">{error}</div>}

          <section className="blog-card">
            <label className="blog-field">
              <span>Blog Title <em>*</em></span>
              <input
                value={editing.title}
                onChange={(e) => update("title", e.target.value)}
                placeholder="Enter an engaging blog title..."
              />
            </label>
          </section>

          <section className="blog-card">
            <label className="blog-field">
              <span>Excerpt (Short Description)</span>
              <textarea
                rows={3}
                maxLength={500}
                value={editing.excerpt}
                onChange={(e) => update("excerpt", e.target.value)}
                placeholder="A brief summary of the blog post (shown in previews)..."
              />
              <small className="char-count">{excerptLen} / 500 characters</small>
            </label>
          </section>

          <section className="blog-card">
            <div className="blog-field">
              <span>Content <em>*</em></span>
              <RichTextEditor
                value={editing.content}
                onChange={(html) => update("content", html)}
                placeholder="Write your blog content..."
              />
            </div>
          </section>

          <section className="blog-label-split">
            <LabelPicker
              label="Categories"
              kind="category"
              options={library.categories}
              selected={editing.categories || []}
              onToggle={toggleCategory}
              onRemoveSelected={removeCategory}
              onCreate={addCategory}
              onDeleteSaved={(name) => forgetLabel("category", name)}
            />
            <LabelPicker
              label="Tags"
              kind="tag"
              options={library.tags}
              selected={editing.tags || []}
              onToggle={toggleTag}
              onRemoveSelected={removeTag}
              onCreate={addTag}
              onDeleteSaved={(name) => forgetLabel("tag", name)}
            />
          </section>

          <section className="blog-card">
            <label className="blog-field">
              <span>Featured Image URL</span>
              <input
                value={editing.cover_image_url}
                onChange={(e) => update("cover_image_url", e.target.value)}
                placeholder="https://example.com/image.jpg"
              />
            </label>
          </section>

          <section className="blog-card">
            <h3 className="blog-card-heading">SEO Settings</h3>
            <label className="blog-field">
              <span>Meta Title</span>
              <input
                value={editing.meta_title}
                maxLength={60}
                onChange={(e) => update("meta_title", e.target.value)}
                placeholder="SEO title (defaults to blog title if empty)"
              />
              <small className="char-count">{metaTitleLen} / 60 characters (optimal for search engines)</small>
            </label>
            <label className="blog-field">
              <span>Meta Description</span>
              <textarea
                rows={3}
                maxLength={160}
                value={editing.meta_description}
                onChange={(e) => update("meta_description", e.target.value)}
                placeholder="SEO description (defaults to excerpt if empty)"
              />
              <small className="char-count">{metaDescLen} / 160 characters (optimal for search engines)</small>
            </label>
          </section>

          <section className="blog-card">
            <h3 className="blog-card-heading">Publishing Options</h3>
            <label className="blog-field">
              <span>Status</span>
              <select value={editing.status} onChange={(e) => update("status", e.target.value)}>
                <option value="draft">Draft (Not visible to public)</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label className="featured-check">
              <input
                type="checkbox"
                checked={Boolean(editing.is_featured)}
                onChange={(e) => update("is_featured", e.target.checked)}
              />
              <span>
                <strong>Mark as Featured</strong>
                <small>Show in featured section</small>
              </span>
            </label>
          </section>

          <div className="blog-editor-actions">
            <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button>
            <button type="button" className="btn primary" disabled={busy} onClick={save}>
              <Save size={14} /> {editing.id ? "Save changes" : "Create Blog"}
            </button>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell admin>
      <Topbar
        title="Blog CMS"
        subtitle="Manage public content from the same admin portal."
        action={<button className="btn primary small" onClick={openCreate}><Plus size={14} /> New post</button>}
      />
      <div className="content-wrap">
        <div className="table-card">
          <div className="data-table blog-head">
            <span>Post</span><span>Status</span><span>Category</span><span>Views</span><span>Updated</span><span />
          </div>
          {posts.map((p) => (
            <div className="data-table blog-row" key={p.id}>
              <div>
                <strong>{p.title}</strong>
                <small>/{p.slug}{p.is_featured ? " · featured" : ""}</small>
              </div>
              <StatusBadge status={p.status} />
              <span>{p.category || "—"}</span>
              <span>{p.view_count || 0}</span>
              <span className="muted">{formatDate(p.updated_at)}</span>
              <div className="row-actions">
                <button type="button" onClick={() => openEdit(p)}><Edit3 size={14} /></button>
                <button type="button" className="danger" onClick={() => del(p.id)}><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
          {!posts.length && <div className="empty-box">No posts yet.</div>}
        </div>
        <div className="pager">
          <button type="button" className="btn ghost small" disabled={page <= 1} onClick={() => load(page - 1)}>Previous</button>
          <span>Page {pagination.page || page} of {pagination.totalPages || 1} · {pagination.total ?? 0} total</span>
          <button
            type="button"
            className="btn ghost small"
            disabled={(pagination.page || page) >= (pagination.totalPages || 1)}
            onClick={() => load(page + 1)}
          >
            Next
          </button>
        </div>
        {error && <div className="error-box">{error}</div>}
      </div>
    </AppShell>
  );
}