import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowLeft, Clock3, Tag, ArrowUpRight } from "lucide-react";

import MarketingNav from "../components/MarketingNav";
import MarketingFooter from "../components/MarketingFooter";
import { api, getErrorMessage } from "../api/client";
import { formatDate } from "../utils/format";
import "../styles/blog-post.css";

function categoryList(post) {
  return String(post?.category || "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
}

export default function BlogPostPage() {
  const { slug } = useParams();

  const [post, setPost] = useState(null);
  const [related, setRelated] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    setPost(null);
    setError("");

    api
      .get(`/api/blogs/${slug}`)
      .then((r) => setPost(r.data))
      .catch((e) => setError(getErrorMessage(e, "Blog not found")));

    api
      .get("/api/blogs?limit=12")
      .then((r) => setRelated(r.data.posts || []))
      .catch(() => setRelated([]));
  }, [slug]);

  const others = related
    .filter((p) => p.slug !== slug)
    .sort((a, b) => {
      const mine = new Set(categoryList(post));

      const aHit = categoryList(a).some((c) => mine.has(c)) ? 1 : 0;
      const bHit = categoryList(b).some((c) => mine.has(c)) ? 1 : 0;

      return bHit - aHit;
    })
    .slice(0, 3);

  return (
    <div className="marketing-page home-solid vlogs-page">

      {/* =========================
          NAVIGATION
      ========================= */}
      <MarketingNav />

      {/* =========================
          BLOG ARTICLE
      ========================= */}
      <article className="page-container vlog-article">

        {/* Back button */}
        <Link to="/blogs" className="back-link vlog-back">
          <ArrowLeft size={15} />
          <span>Back to Blogs</span>
        </Link>

        {/* Error */}
        {error && (
          <div className="error-box">
            {error}
          </div>
        )}

        {/* Loading */}
        {!post && !error && (
          <div className="loading-surface">
            <div className="spinner" />
          </div>
        )}

        {/* =========================
            BLOG CONTENT
        ========================= */}
        {post && (
          <>
            {/* Article header */}
            <motion.div
              className="blog-article-head"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
            >

              <h1>
                {post.title}
              </h1>

              <div className="blog-article-meta">

                {post.category && (
                  <span className="blog-pill">
                    <Tag size={11} />
                    {post.category}
                  </span>
                )}

                <span className="muted">
                  <Clock3 size={12} />
                  {post.reading_time_min || 1} min read
                </span>

                <span className="muted">
                  {formatDate(post.published_at, true)}
                </span>

                {post.author?.username && (
                  <span className="muted">
                    by {post.author.username}
                  </span>
                )}

              </div>
            </motion.div>

            {post.cover_image_url && (
              <motion.div
                className="blog-article-cover"
                style={{ backgroundImage: `url(${post.cover_image_url})` }}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.08 }}
              />
            )}

            {post.excerpt && (
              <motion.p
                className="blog-article-excerpt"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.15 }}
              >
                {post.excerpt}
              </motion.p>
            )}

            {/* Main content */}
            <div
              className="blog-article-content"
              dangerouslySetInnerHTML={{
                __html: post.content || "",
              }}
            />

            {/* Tags */}
            {(post.tags || []).length > 0 && (
              <div className="blog-post-tags">
                <div className="blog-post-tags-label">
                  <span>Topics</span>
                </div>

                <div className="tag-chips">
                  {post.tags.map((t) => (
                    <span className="tag-chip" key={t}>
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

      </article>

        {post && others.length > 0 && (
          <section className="related-blogs-section page-container">

            <div className="related-blogs-header">

              <div>
                <h2>
                  Related blogs
                </h2>

                <p>
                  More to explore.
                </p>
              </div>

              <Link
                to="/blogs"
                className="related-view-all"
              >
                View all
                <ArrowUpRight size={15} />
              </Link>

            </div>

            <div className="related-blogs-grid">

              {others.map((p) => (
                <Link
                  to={`/blogs/${p.slug}`}
                  className="related-blog-card"
                  key={p.id}
                >
                  <div
                    className="related-blog-cover"
                    style={p.cover_image_url ? { backgroundImage: `url(${p.cover_image_url})` } : undefined}
                  />
                  <div className="related-blog-sheet">
                    <span className="related-blog-kicker">
                      {(p.category || "Article").split(",")[0]} · {formatDate(p.published_at)}
                    </span>
                    <h3>{p.title}</h3>
                    {p.excerpt && <p>{p.excerpt}</p>}
                  </div>
                </Link>
              ))}

            </div>

          </section>
        )}

      {/* =========================
          FOOTER
      ========================= */}
      <MarketingFooter />

    </div>
  );
}
