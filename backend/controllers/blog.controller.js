// controllers/blog.controller.js
// Public blog endpoints (published posts only) + admin CRUD.

const { Op } = require("sequelize");
const { sequelize, BlogPost, User, BlogLabel } = require("../models");
const { uniqueSlug } = require("../utils/slug");
const { getPagination, pageMeta } = require("../utils/pagination");

const AUTHOR_INCLUDE = { model: User, as: "author", attributes: ["id", "username"], required: false };
const LIST_ATTRS = ["id", "title", "slug", "excerpt", "cover_image_url", "category", "tags", "reading_time_min", "published_at", "created_at", "is_featured"];

const isLive = () => ({ status: "published", published_at: { [Op.lte]: new Date() } });

// ================================================================ PUBLIC
// GET /api/blogs?page&limit&category&tag&search
async function listPublished(req, res) {
  const { page, limit, offset } = getPagination(req.query, 9, 50);
  const where = isLive();
  if (req.query.category) where.category = req.query.category;
  if (req.query.tag) where.tags = { [Op.contains]: [req.query.tag] };
  if (req.query.search) {
    const s = `%${req.query.search}%`;
    where[Op.and] = [{ [Op.or]: [{ title: { [Op.iLike]: s } }, { excerpt: { [Op.iLike]: s } }] }];
  }

  const { rows, count } = await BlogPost.findAndCountAll({
    where,
    attributes: LIST_ATTRS,
    include: [AUTHOR_INCLUDE],
    order: [["published_at", "DESC"]],
    limit,
    offset,
  });
  res.json({ posts: rows, pagination: pageMeta(count, page, limit) });
}

// GET /api/blogs/categories
async function listCategories(_req, res) {
  const rows = await BlogPost.findAll({
    where: { ...isLive(), category: { [Op.ne]: null } },
    attributes: ["category", [sequelize.fn("COUNT", "*"), "count"]],
    group: ["category"],
    order: [["category", "ASC"]],
    raw: true,
  });
  res.json({ categories: rows.map((r) => ({ category: r.category, count: Number(r.count) })) });
}

// GET /api/blogs/notifications — unread published posts for the signed-in user
async function listNotifications(req, res) {
  const user = await User.findByPk(req.user.sub);
  if (!user) return res.status(401).json({ error: "Authentication required" });
  const since = user.blogs_seen_at || user.registered_at || new Date();
  const where = {
    status: "published",
    published_at: { [Op.gt]: since, [Op.lte]: new Date() },
    [Op.or]: [{ author_id: null }, { author_id: { [Op.ne]: user.id } }],
  };
  const count = await BlogPost.count({ where });
  const posts = await BlogPost.findAll({
    where,
    attributes: LIST_ATTRS,
    order: [["published_at", "DESC"]],
    limit: 8,
  });
  res.json({ count, posts });
}

// POST /api/blogs/notifications/read
async function markNotificationsRead(req, res) {
  const user = await User.findByPk(req.user.sub);
  if (!user) return res.status(401).json({ error: "Authentication required" });
  user.blogs_seen_at = new Date();
  user.updated_at = new Date();
  await user.save();
  res.json({ ok: true, blogs_seen_at: user.blogs_seen_at });
}

// GET /api/blogs/:slug
async function getBySlug(req, res) {
  const post = await BlogPost.findOne({ where: { slug: req.params.slug, ...isLive() }, include: [AUTHOR_INCLUDE] });
  if (!post) return res.status(404).json({ error: "Blog post not found" });
  BlogPost.increment("view_count", { where: { id: post.id } }).catch(() => {});
  res.json(post);
}

// ================================================================= ADMIN
// GET /api/admin/blogs?page&limit&status&search
async function adminList(req, res) {
  const { page, limit, offset } = getPagination(req.query);
  const where = {};
  if (req.query.status) where.status = req.query.status;
  if (req.query.search) {
    const s = `%${req.query.search}%`;
    where[Op.or] = [{ title: { [Op.iLike]: s } }, { slug: { [Op.iLike]: s } }];
  }
  const { rows, count } = await BlogPost.findAndCountAll({
    where,
    attributes: [...LIST_ATTRS, "status", "view_count", "updated_at"],
    include: [AUTHOR_INCLUDE],
    order: [["created_at", "DESC"]],
    limit,
    offset,
  });
  res.json({ posts: rows, pagination: pageMeta(count, page, limit) });
}

// GET /api/admin/blogs/:id
async function adminGet(req, res) {
  const post = await BlogPost.findByPk(req.params.id, { include: [AUTHOR_INCLUDE] });
  if (!post) return res.status(404).json({ error: "Blog post not found" });
  res.json(post);
}

function cleanTags(tags) {
  if (tags === undefined) return undefined;
  const arr = Array.isArray(tags) ? tags : String(tags).split(",");
  return [...new Set(arr.map((t) => String(t).trim()).filter(Boolean))];
}

async function rememberLabels(category, tags) {
  const names = [];
  String(category || "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean)
    .forEach((name) => names.push({ kind: "category", name }));
  (Array.isArray(tags) ? tags : []).forEach((name) => {
    const trimmed = String(name).trim();
    if (trimmed) names.push({ kind: "tag", name: trimmed });
  });
  for (const row of names) {
    await BlogLabel.findOrCreate({ where: { kind: row.kind, name: row.name }, defaults: row });
  }
}

async function adminForgetLabel(req, res) {
  const kind = req.query.kind === "tag" ? "tag" : "category";
  const name = String(req.query.name || "").trim();
  if (!name) return res.status(400).json({ error: "name is required" });

  await sequelize.transaction(async (transaction) => {
    await BlogLabel.destroy({ where: { kind, name }, transaction });

    const posts = await BlogPost.findAll({ attributes: ["id", "category", "tags"], transaction });
    for (const post of posts) {
      if (kind === "category") {
        const next = String(post.category || "")
          .split(",")
          .map((c) => c.trim())
          .filter((c) => c && c !== name);
        const joined = next.join(", ") || null;
        if ((post.category || null) !== joined) {
          post.category = joined;
          await post.save({ transaction });
        }
      } else if (Array.isArray(post.tags) && post.tags.includes(name)) {
        post.tags = post.tags.filter((t) => t !== name);
        await post.save({ transaction });
      }
    }
  });

  res.json({ deleted: true, kind, name });
}

async function adminRememberLabel(req, res) {
  const kind = req.body.kind === "tag" ? "tag" : "category";
  const name = String(req.body.name || "").trim();
  if (!name) return res.status(400).json({ error: "name is required" });
  const [row] = await BlogLabel.findOrCreate({ where: { kind, name }, defaults: { kind, name } });
  res.status(201).json(row);
}

async function adminLabels(_req, res) {
  let labels = await BlogLabel.findAll({ order: [["name", "ASC"]] });
  if (!labels.length) {
    const posts = await BlogPost.findAll({ attributes: ["category", "tags"] });
    for (const post of posts) await rememberLabels(post.category, post.tags);
    labels = await BlogLabel.findAll({ order: [["name", "ASC"]] });
  }
  res.json({
    categories: labels.filter((l) => l.kind === "category").map((l) => l.name),
    tags: labels.filter((l) => l.kind === "tag").map((l) => l.name),
  });
}

// POST /api/admin/blogs
async function adminCreate(req, res) {
  const {
    title, content, excerpt, cover_image_url, category, tags, status,
    meta_title, meta_description, slug, published_at, is_featured,
  } = req.body;
  if (!title || !content) return res.status(400).json({ error: "title and content are required" });
  if (status && !["draft", "published", "archived"].includes(status)) {
    return res.status(400).json({ error: "status must be draft, published or archived" });
  }

  const finalStatus = status || "draft";
  const post = await BlogPost.create({
    author_id: req.user.sub,
    title,
    slug: await uniqueSlug(BlogPost, slug || title),
    content,
    excerpt: excerpt || null,
    cover_image_url: cover_image_url || null,
    category: category || null,
    tags: cleanTags(tags) || [],
    status: finalStatus,
    is_featured: Boolean(is_featured),
    meta_title: meta_title || null,
    meta_description: meta_description || null,
    published_at: finalStatus === "published" ? (published_at ? new Date(published_at) : new Date()) : null,
  });
  await rememberLabels(post.category, post.tags);
  res.status(201).json(post);
}

// PUT /api/admin/blogs/:id  (partial update)
async function adminUpdate(req, res) {
  const post = await BlogPost.findByPk(req.params.id);
  if (!post) return res.status(404).json({ error: "Blog post not found" });

  const fields = ["title", "content", "excerpt", "cover_image_url", "category", "meta_title", "meta_description"];
  for (const f of fields) if (req.body[f] !== undefined) post[f] = req.body[f];
  if (req.body.tags !== undefined) post.tags = cleanTags(req.body.tags);
  if (req.body.is_featured !== undefined) post.is_featured = Boolean(req.body.is_featured);
  // The slug stays stable (public URLs) unless explicitly changed.
  if (req.body.slug) post.slug = await uniqueSlug(BlogPost, req.body.slug, post.id);

  if (req.body.status !== undefined) {
    if (!["draft", "published", "archived"].includes(req.body.status)) {
      return res.status(400).json({ error: "status must be draft, published or archived" });
    }
    if (req.body.status === "published" && !post.published_at) post.published_at = new Date();
    post.status = req.body.status;
  }
  if (req.body.published_at !== undefined) post.published_at = req.body.published_at ? new Date(req.body.published_at) : null;

  await post.save();
  await rememberLabels(post.category, post.tags);
  res.json(post);
}

// PATCH /api/admin/blogs/:id/status  body: { status }
async function adminSetStatus(req, res) {
  const { status } = req.body;
  if (!["draft", "published", "archived"].includes(status)) {
    return res.status(400).json({ error: "status must be draft, published or archived" });
  }
  const post = await BlogPost.findByPk(req.params.id);
  if (!post) return res.status(404).json({ error: "Blog post not found" });
  if (status === "published" && !post.published_at) post.published_at = new Date();
  post.status = status;
  await post.save();
  res.json(post);
}

// DELETE /api/admin/blogs/:id
async function adminDelete(req, res) {
  const deleted = await BlogPost.destroy({ where: { id: req.params.id } });
  if (!deleted) return res.status(404).json({ error: "Blog post not found" });
  res.json({ deleted: true, id: req.params.id });
}

module.exports = {
  listPublished, listCategories, getBySlug, listNotifications, markNotificationsRead,
  adminList, adminGet, adminCreate, adminUpdate, adminSetStatus, adminDelete, adminLabels, adminRememberLabel, adminForgetLabel,
};