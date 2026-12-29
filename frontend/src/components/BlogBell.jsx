import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { Bell, Clock3 } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { formatDate } from "../utils/format";

export default function BlogBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [posts, setPosts] = useState([]);
  const ref = useRef(null);
  const openRef = useRef(false);

  async function load() {
    if (!user) return;
    try {
      const r = await api.get("/api/blogs/notifications");
      const next = r.data.posts || [];
      setCount(r.data.count || 0);
      setPosts((prev) => (openRef.current && !next.length ? prev : next));
    } catch {
      /* keep last known badge */
    }
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 45000);
    return () => clearInterval(id);
  }, [user?.id]);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    function onDoc(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  if (!user) return null;

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && count > 0) {
      try {
        await api.post("/api/blogs/notifications/read");
        setCount(0);
      } catch {
        /* badge stays until the next successful read */
      }
    }
  }

  function openPost(slug) {
    setOpen(false);
    navigate(`/blogs/${slug}`);
  }

  const badge = count > 9 ? "9+" : String(count);

  return (
    <div className="notif-wrap" ref={ref}>
      <button type="button" className="icon-button notif-btn" title="New blogs" onClick={toggle} aria-expanded={open}>
        <Bell size={17} />
        {count > 0 && <span className="notif-badge">{badge}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="notif-pop"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
          >
            <div className="notif-pop-head">
              <strong>New blogs</strong>
              <small>{posts.length ? `${posts.length} latest` : "You're caught up"}</small>
            </div>
            {!posts.length && <div className="notif-empty">No new posts right now.</div>}
            {posts.map((p) => (
              <button type="button" className="notif-item" key={p.id} onClick={() => openPost(p.slug)}>
                <strong>{p.title}</strong>
                <span>{p.excerpt || p.category || "Open this blog"}</span>
                <small><Clock3 size={11} /> {formatDate(p.published_at)}</small>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
