import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, BookOpen, Check, ChevronDown, Hash, Search, SlidersHorizontal, X } from "lucide-react";
import { api } from "../api/client";
import BlogGallery from "./BlogGallery";
import "../styles/journal.css";

function categoryList(post) {
  return String(post?.category || "").split(",").map((name) => name.trim()).filter(Boolean);
}

function postTags(post) {
  return (Array.isArray(post.tags) ? post.tags : []).filter((name) => typeof name === "string" && name.trim());
}

function TagFilter({ options, selected, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef(null);
  const trigger = useRef(null);
  const search = useRef(null);
  const menuId = useId();
  const reducedMotion = useReducedMotion();
  const matching = options.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    if (!open) return undefined;
    search.current?.focus();
    function outside(event) {
      if (!box.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div
      className="journal-tag-filter"
      ref={box}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <span className="journal-field-label" id={menuId + "-label"}>Tags</span>
      <button
        type="button"
        ref={trigger}
        className={"journal-filter-trigger " + (open ? "is-open" : "")}
        aria-labelledby={menuId + "-label " + menuId + "-value"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={() => { setOpen((value) => !value); setQuery(""); }}
      >
        <Hash size={16} aria-hidden="true" />
        <span id={menuId + "-value"}>{selected.length ? selected.length + " selected" : "Explore topics"}</span>
        <ChevronDown size={16} className="journal-chevron" aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            className="journal-tag-menu"
            role="dialog"
            aria-label="Filter articles by tags"
            initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
            transition={{ duration: reducedMotion ? 0 : 0.18 }}
          >
            <label className="journal-tag-search">
              <Search size={15} aria-hidden="true" />
              <input ref={search} aria-label="Search tags" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a tag…" />
            </label>
            <div className="journal-tag-options">
              {matching.map((name) => (
                <label className="journal-tag-option" key={name}>
                  <input type="checkbox" checked={selected.includes(name)} onChange={() => onChange(selected.includes(name) ? selected.filter((item) => item !== name) : [...selected, name])} />
                  <span className="journal-check"><Check size={12} aria-hidden="true" /></span>
                  <span>{name}</span>
                </label>
              ))}
              {!matching.length && <p className="journal-menu-empty">{options.length ? "No tags found. Try another search." : "Tags will appear with published articles."}</p>}
            </div>
            <div className="journal-menu-footer">
              <span>Match any selected tag</span>
              <button type="button" onClick={close}>Done <Check size={13} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function HomeJournal() {
  const [posts, setPosts] = useState([]);
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const reducedMotion = useReducedMotion();
  const categoryId = useId();
  const headingId = useId();

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(false);
    api.get("/api/blogs?limit=30")
      .then((response) => { if (current) setPosts(response.data.posts || []); })
      .catch(() => { if (current) setError(true); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [retry]);

  const categories = useMemo(() => [...new Set(posts.flatMap(categoryList))].sort((a, b) => a.localeCompare(b)), [posts]);
  const availableTags = useMemo(() => [...new Set(posts.flatMap(postTags))].sort((a, b) => a.localeCompare(b)), [posts]);
  const visible = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return posts.filter((post) => {
      if (category && !categoryList(post).includes(category)) return false;
      if (tags.length && !tags.some((name) => postTags(post).includes(name))) return false;
      const text = [post.title, post.excerpt, post.category, ...postTags(post)].join(" ").toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [posts, category, tags, query]);
  const hasFilters = Boolean(category || tags.length || query.trim());

  function clearFilters() {
    setCategory("");
    setTags([]);
    setQuery("");
  }

  return (
    <section className="home-journal page-container blog-library" id="blogs" aria-labelledby={headingId}>
      <motion.div
        className="journal-intro"
        initial={{ opacity: 0, y: reducedMotion ? 0 : 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: reducedMotion ? 0 : 0.5 }}
      >
        <h1 id={headingId} className="journal-word">Blogs<span>.</span></h1>
        <p className="journal-description">Fresh perspectives on performance, SEO, and building a better web. Pick a story to take a closer look.</p>
      </motion.div>

      <div className="journal-tools">
        <div className="journal-search">
          <Search size={18} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search articles" placeholder="Search articles and ideas…" disabled={loading || error} />
          {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear article search"><X size={15} /></button>}
        </div>
        <div className="journal-category-filter">
          <label className="journal-field-label" htmlFor={categoryId}>Categories</label>
          <div className="journal-select-wrap">
            <SlidersHorizontal size={15} aria-hidden="true" />
            <select id={categoryId} value={category} onChange={(event) => setCategory(event.target.value)} disabled={loading || error}>
              <option value="">All categories</option>
              {categories.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
        </div>
        <TagFilter options={availableTags} selected={tags} onChange={setTags} disabled={loading || error} />
      </div>

      {!loading && !error && (
        <div className="journal-results-bar">
          <p role="status" aria-live="polite"><strong>{visible.length}</strong> {visible.length === 1 ? "article" : "articles"} to explore</p>
          {hasFilters && <button className="journal-clear" type="button" onClick={clearFilters}>Clear filters <X size={13} /></button>}
        </div>
      )}

      <AnimatePresence initial={false}>
        {tags.length > 0 && (
          <motion.div className="journal-selected-tags" layout={!reducedMotion} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {tags.map((name) => <button type="button" key={name} onClick={() => setTags((current) => current.filter((item) => item !== name))} aria-label={"Remove tag filter " + name}><Hash size={12} />{name}<X size={12} /></button>)}
          </motion.div>
        )}
      </AnimatePresence>

      {loading && <div className="journal-loading" role="status"><span className="spinner" aria-hidden="true" /> Loading articles…</div>}
      {!loading && error && <div className="journal-empty" role="alert"><BookOpen size={28} /><h3>The articles couldn't load.</h3><p>Please try again in a moment.</p><button type="button" onClick={() => setRetry((value) => value + 1)}>Try again <ArrowRight size={15} /></button></div>}
      {!loading && !error && !visible.length && (
        <div className="journal-empty">
          <BookOpen size={28} />
          <h3>{posts.length ? "A fresh search might help." : "Good ideas are on their way."}</h3>
          <p>{posts.length ? "Try another topic or clear your filters to explore the articles." : "Our latest website audit insights will appear here when they're published."}</p>
          {hasFilters && <button type="button" onClick={clearFilters}>Clear filters <ArrowRight size={15} /></button>}
        </div>
      )}

      {!loading && !error && visible.length > 0 && <BlogGallery posts={visible} />}
    </section>
  );
}
