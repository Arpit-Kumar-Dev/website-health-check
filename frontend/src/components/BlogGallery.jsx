import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Clock3, MousePointer2, X } from "lucide-react";
import { formatDate } from "../utils/format";
import "../styles/blog-gallery.css";

function keyFor(post) {
  return String(post.id ?? post.slug);
}

function categoryFor(post) {
  return String(post.category || "Insights").split(",").map((name) => name.trim()).filter(Boolean).join(" / ");
}

function Cover({ post, layoutId, reducedMotion }) {
  const [failedSource, setFailedSource] = useState(null);
  const source = post.cover_image_url;
  const hasImage = source && source !== failedSource;
  const topic = String(post.category || "Insights").split(",")[0].trim().toLowerCase();
  const coverHeadline = { performance: "Make\nit faster.", seo: "Get\nfound.", accessibility: "For\neveryone." }[topic] || "Good\nideas.";
  const tone = [...String(post.category || post.id || post.title || "")].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 3;

  return (
    <motion.div className={"blog-gallery-visual tone-" + tone + " " + (hasImage ? "has-image" : "is-typographic")} layoutId={reducedMotion ? undefined : layoutId}>
      {hasImage ? (
        <img key={source} src={source} alt="" loading="lazy" decoding="async" onError={() => setFailedSource(source)} />
      ) : (
        <div className="blog-gallery-type" aria-hidden="true">
          <span>WEBSITE HEALTH CHECK</span>
          <strong>{coverHeadline}<i>â†—</i></strong>
          <span className="blog-gallery-type-line" />
        </div>
      )}
    </motion.div>
  );
}

export default function BlogGallery({ posts = [] }) {
  const [selectedKey, setSelectedKey] = useState(null);
  const [scrollState, setScrollState] = useState({ overflow: false, start: true, end: true });
  const rail = useRef(null);
  const closeTimer = useRef(null);
  const dismissed = useRef(null);
  const groupId = useId();
  const reducedMotion = useReducedMotion();
  const transition = reducedMotion ? { duration: 0 } : { duration: 0.32, ease: [0.22, 1, 0.36, 1] };

  const updateScroll = useCallback(() => {
    const element = rail.current;
    if (!element) return;
    const maximum = element.scrollWidth - element.clientWidth;
    setScrollState({ overflow: maximum > 3, start: element.scrollLeft <= 3, end: element.scrollLeft >= maximum - 3 });
  }, []);

  useEffect(() => {
    const element = rail.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(updateScroll);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    updateScroll();
    return () => observer.disconnect();
  }, [posts, updateScroll]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);
  useEffect(() => {
    if (selectedKey && !posts.some((post) => keyFor(post) === selectedKey)) setSelectedKey(null);
  }, [posts, selectedKey]);

  function open(post) {
    clearTimeout(closeTimer.current);
    setSelectedKey(keyFor(post));
  }

  function close(postKey) {
    clearTimeout(closeTimer.current);
    dismissed.current = postKey;
    setSelectedKey(null);
  }

  function scroll(direction) {
    rail.current?.scrollBy({ left: direction * rail.current.clientWidth * 0.8, behavior: reducedMotion ? "instant" : "smooth" });
  }

  if (!posts.length) return null;

  return (
    <LayoutGroup id={groupId}>
      <div className={"blog-gallery blog-gallery-inline" + (posts.length === 1 ? " is-single" : "")}>
        <div className="blog-gallery-stage">
          <div className="blog-gallery-rail" ref={rail} onScroll={updateScroll} aria-label="Article covers">
            <div className="blog-gallery-track">
              {posts.map((post, index) => {
                const postKey = keyFor(post);
                const active = selectedKey === postKey;
                const detailId = groupId + "-detail-" + postKey;
                return (
                  <motion.article
                    key={postKey}
                    className={"blog-gallery-item" + (active ? " is-active" : "")}
                    initial={false}
                    layout={!reducedMotion}
                    transition={transition}
                    onUpdate={updateScroll}
                    onPointerEnter={(event) => {
                      clearTimeout(closeTimer.current);
                      if (dismissed.current !== postKey && event.pointerType === "mouse" && window.matchMedia("(hover: hover) and (pointer: fine)").matches) open(post);
                    }}
                    onPointerLeave={(event) => {
                      if (event.pointerType !== "mouse") return;
                      dismissed.current = null;
                      const item = event.currentTarget;
                      closeTimer.current = setTimeout(() => {
                        if (!item.contains(document.activeElement)) setSelectedKey((key) => key === postKey ? null : key);
                      }, 120);
                    }}
                    onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(":hover")) setSelectedKey((key) => key === postKey ? null : key);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Escape" && active) {
                        event.preventDefault();
                        close(postKey);
                        event.currentTarget.querySelector(".blog-gallery-card")?.focus({ preventScroll: true });
                      }
                    }}
                  >
                    <motion.button
                      layout="position"
                      transition={transition}
                      type="button"
                      className="blog-gallery-card"
                      onClick={() => open(post)}
                      aria-label={"Preview article: " + post.title}
                      aria-expanded={active}
                      aria-controls={detailId}
                    >
                      <Cover post={post} reducedMotion={reducedMotion} />
                      <span className="blog-gallery-card-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                      <span className="blog-gallery-card-copy">
                        <span className="blog-gallery-category">{categoryFor(post)}</span>
                        <span className="blog-gallery-card-title">{post.title}</span>
                        <span className="blog-gallery-card-action">Explore article <ArrowUpRight size={14} aria-hidden="true" /></span>
                      </span>
                    </motion.button>
                    <motion.div layout="position" transition={transition} id={detailId} className="blog-gallery-detail-copy" hidden={!active}>
                      <div className="blog-gallery-detail-topline">
                        <span className="blog-gallery-category">{categoryFor(post)}</span>
                        <button type="button" className="blog-gallery-close" onClick={(event) => {
                          close(postKey);
                          event.currentTarget.closest(".blog-gallery-item").querySelector(".blog-gallery-card").focus({ preventScroll: true });
                        }} aria-label="Close article preview"><X size={19} aria-hidden="true" /></button>
                      </div>
                      <h2>{post.title}</h2>
                      <div className="blog-gallery-meta">
                        {post.published_at && <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>}
                        <span><Clock3 size={12} aria-hidden="true" />{Math.max(1, Number(post.reading_time_min) || 1)} min read</span>
                      </div>
                      {post.excerpt && <p className="blog-gallery-excerpt">{post.excerpt}</p>}
                      {Array.isArray(post.tags) && (
                        <ul className="blog-gallery-tags" aria-label="Article topics">
                          {post.tags.filter((tag) => typeof tag === "string" && tag.trim()).map((tag, tagIndex) => <li key={tag + tagIndex}>#{tag}</li>)}
                        </ul>
                      )}
                      <Link className="blog-gallery-read" to={"/blogs/" + post.slug}>Read full article <ArrowUpRight size={17} aria-hidden="true" /></Link>
                    </motion.div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </div>
        <div className="blog-gallery-footer">
          <span className="blog-gallery-hint"><MousePointer2 size={13} aria-hidden="true" /><span className="blog-gallery-desktop-hint">Hover over a cover to explore</span><span className="blog-gallery-mobile-hint">{scrollState.overflow ? "Swipe to browse · Tap to explore" : "Tap the cover to explore"}</span></span>
          {scrollState.overflow && (
            <div className="blog-gallery-controls" aria-label="Browse articles">
              <button type="button" aria-label="Previous articles" disabled={scrollState.start} onClick={() => scroll(-1)}><ArrowLeft size={16} aria-hidden="true" /></button>
              <button type="button" aria-label="Next articles" disabled={scrollState.end} onClick={() => scroll(1)}><ArrowRight size={16} aria-hidden="true" /></button>
            </div>
          )}
        </div>
      </div>
    </LayoutGroup>
  );
}
