// controllers/admin.controller.js
// Admin portal API. Every route here is behind requireAdmin.

const { Op, QueryTypes } = require("sequelize");
const { sequelize, User, Audit, AuditPage, AuditEvent, EmailDelivery, LighthouseRun, BlogPost } = require("../models");
const { getPagination, pageMeta } = require("../utils/pagination");

const AUDIT_LIST_ATTRS = [
  "id", "target_url", "normalized_url", "hostname", "status", "progress_percent",
  "lighthouse_status", "created_at", "completed_at", "emailed_at",
];
const SCORE_ATTRS = ["device_preset", "performance_score", "accessibility_score", "best_practices_score", "seo_score"];

// An audit counts as "unregistered" only while it is unclaimed AND its email does
// not belong to a registered (non-deleted) account. The second check matters
// because a registered person can still run a guest audit without logging in,
// which leaves user_id NULL.
const UNREGISTERED_SQL = `a.user_id IS NULL AND NOT EXISTS (
  SELECT 1 FROM users u WHERE u.email = a.requester_email AND u.deleted_at IS NULL
)`;

// ---------------------------------------------------------------- dashboard
// GET /api/admin/dashboard/stats
async function getStats(_req, res) {
  const [registeredUsers, guestRow, totalAudits, last7d, byStatus, blogsByStatus, avgScoreRow, trendRows, recentAudits] = await Promise.all([
    User.count({ where: { deleted_at: null } }),
    sequelize.query(`SELECT COUNT(DISTINCT a.requester_email)::int AS n FROM audits a WHERE ${UNREGISTERED_SQL}`, { type: QueryTypes.SELECT }),
    Audit.count(),
    Audit.count({ where: { created_at: { [Op.gte]: new Date(Date.now() - 7 * 86400000) } } }),
    Audit.findAll({ attributes: ["status", [sequelize.fn("COUNT", "*"), "count"]], group: ["status"], raw: true }),
    BlogPost.findAll({ attributes: ["status", [sequelize.fn("COUNT", "*"), "count"]], group: ["status"], raw: true }),
    LighthouseRun.findOne({ attributes: [[sequelize.fn("AVG", sequelize.col("performance_score")), "avg"], [sequelize.fn("AVG", sequelize.col("seo_score")), "seo"], [sequelize.fn("AVG", sequelize.col("accessibility_score")), "accessibility"], [sequelize.fn("AVG", sequelize.col("best_practices_score")), "bestPractices"]], raw: true }),
    sequelize.query(
      `SELECT TO_CHAR(gs.month, 'YYYY-MM') AS month,
              COUNT(a.id)::int AS count
         FROM generate_series(
                date_trunc('month', CURRENT_DATE) - INTERVAL '11 months',
                date_trunc('month', CURRENT_DATE),
                INTERVAL '1 month'
              ) AS gs(month)
         LEFT JOIN audits a ON date_trunc('month', a.created_at) = gs.month
        GROUP BY gs.month
        ORDER BY gs.month`,
      { type: QueryTypes.SELECT }
    ),
    Audit.findAll({ attributes: ["id", "target_url", "status", "progress_percent", "requester_email", "created_at", "completed_at"], order: [["created_at", "DESC"]], limit: 6, raw: true }),
  ]);

  res.json({
    registeredUsers,
    unregisteredUsers: guestRow[0].n,
    totalAudits,
    auditsLast7Days: last7d,
    auditsByStatus: Object.fromEntries(byStatus.map((r) => [r.status, Number(r.count)])),
    blogsByStatus: Object.fromEntries(blogsByStatus.map((r) => [r.status, Number(r.count)])),
    averageScores: avgScoreRow ? {
      performance: avgScoreRow.avg == null ? null : Math.round(Number(avgScoreRow.avg) * 100),
      seo: avgScoreRow.seo == null ? null : Math.round(Number(avgScoreRow.seo) * 100),
      accessibility: avgScoreRow.accessibility == null ? null : Math.round(Number(avgScoreRow.accessibility) * 100),
      bestPractices: avgScoreRow.bestPractices == null ? null : Math.round(Number(avgScoreRow.bestPractices) * 100),
    } : null,
    auditTrend: trendRows.map((r) => ({ month: r.month, count: Number(r.count) })),
    recentAudits,
  });
}

// ---------------------------------------------------- registered users
// GET /api/admin/users/registered?page&limit&search&verified=true|false
async function listRegisteredUsers(req, res) {
  const { page, limit, offset } = getPagination(req.query);
  const where = { deleted_at: null };

  if (req.query.search) {
    const s = `%${req.query.search}%`;
    where[Op.or] = [{ email: { [Op.iLike]: s } }, { username: { [Op.iLike]: s } }];
  }
  if (req.query.verified === "true") where.email_verified_at = { [Op.ne]: null };
  if (req.query.verified === "false") where.email_verified_at = null;

  const { rows, count } = await User.findAndCountAll({
    where,
    attributes: { exclude: ["password_hash"] },
    include: [
      {
        model: Audit,
        as: "audits",
        attributes: ["id", "target_url", "hostname", "status", "created_at"],
        separate: true,
        order: [["created_at", "DESC"]],
      },
    ],
    order: [["registered_at", "DESC"]],
    limit,
    offset,
  });

  const users = rows.map((u) => {
    const j = u.toJSON();
    return {
      ...j,
      total_audits: j.audits.length,
      urls: j.audits.map((a) => ({ audit_id: a.id, url: a.target_url, hostname: a.hostname, status: a.status, created_at: a.created_at })),
      audits: undefined,
    };
  });

  res.json({ users, pagination: pageMeta(count, page, limit) });
}

// GET /api/admin/users/registered/:id
async function getRegisteredUser(req, res) {
  const user = await User.findOne({
    where: { id: req.params.id, deleted_at: null },
    attributes: { exclude: ["password_hash"] },
    include: [
      {
        model: Audit,
        as: "audits",
        attributes: { exclude: ["report_token"] },
        include: [{ model: LighthouseRun, as: "lighthouseRuns", attributes: SCORE_ATTRS }],
      },
    ],
    order: [[{ model: Audit, as: "audits" }, "created_at", "DESC"]],
  });
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(user);
}

// PATCH /api/admin/users/registered/:id/role   body: { role: "user" | "admin" }
async function updateUserRole(req, res) {
  const { role } = req.body;
  if (!["user", "admin"].includes(role)) return res.status(400).json({ error: "role must be 'user' or 'admin'" });
  if (req.params.id === req.user.sub && role !== "admin") {
    return res.status(400).json({ error: "You cannot remove your own admin role" });
  }
  const user = await User.findOne({ where: { id: req.params.id, deleted_at: null } });
  if (!user) return res.status(404).json({ error: "User not found" });
  user.role = role;
  user.updated_at = new Date();
  await user.save();
  res.json({ id: user.id, email: user.email, role: user.role });
}

// DELETE /api/admin/users/registered/:id  (soft delete; audits are kept)
async function deleteUser(req, res) {
  if (req.params.id === req.user.sub) return res.status(400).json({ error: "You cannot delete your own account" });
  const user = await User.findOne({ where: { id: req.params.id, deleted_at: null } });
  if (!user) return res.status(404).json({ error: "User not found" });
  user.deleted_at = new Date();
  await user.save();
  res.json({ deleted: true, id: user.id });
}

// -------------------------------------------------- unregistered users
// "Unregistered" = people who ran an audit as a guest and it is still unclaimed
// (audits.user_id IS NULL). They are grouped by the email they typed in.
// GET /api/admin/users/unregistered?page&limit&search
async function listUnregisteredUsers(req, res) {
  const { page, limit, offset } = getPagination(req.query);
  const search = req.query.search ? `%${req.query.search}%` : null;
  const filter = search
    ? "AND (a.requester_email ILIKE :search OR a.requester_name ILIKE :search OR a.target_url ILIKE :search)"
    : "";

  const rows = await sequelize.query(
    `SELECT a.requester_email AS email,
            (array_agg(a.requester_name ORDER BY a.created_at DESC))[1] AS name,
            COUNT(*)::int AS total_audits,
            MIN(a.created_at) AS first_audit_at,
            MAX(a.created_at) AS last_audit_at,
            json_agg(json_build_object(
              'audit_id', a.id, 'url', a.target_url, 'hostname', a.hostname,
              'status', a.status, 'created_at', a.created_at
            ) ORDER BY a.created_at DESC) AS urls
       FROM audits a
      WHERE ${UNREGISTERED_SQL} ${filter}
      GROUP BY a.requester_email
      ORDER BY MAX(a.created_at) DESC
      LIMIT :limit OFFSET :offset`,
    { replacements: { search, limit, offset }, type: QueryTypes.SELECT }
  );

  const [{ n }] = await sequelize.query(
    `SELECT COUNT(DISTINCT a.requester_email)::int AS n FROM audits a WHERE ${UNREGISTERED_SQL} ${filter}`,
    { replacements: { search }, type: QueryTypes.SELECT }
  );

  res.json({ users: rows, pagination: pageMeta(n, page, limit) });
}

// GET /api/admin/users/unregistered/audits?email=someone@example.com
async function getUnregisteredUserAudits(req, res) {
  const { email } = req.query;
  if (!email) return res.status(400).json({ error: "email query parameter is required" });

  const registered = await User.findOne({ where: { email, deleted_at: null }, attributes: ["id"] });
  if (registered) return res.status(404).json({ error: "This email now belongs to a registered user" });

  const audits = await Audit.findAll({
    where: { user_id: null, requester_email: email },
    attributes: { exclude: ["report_token"] },
    include: [{ model: LighthouseRun, as: "lighthouseRuns", attributes: SCORE_ATTRS }],
    order: [["created_at", "DESC"]],
  });
  if (!audits.length) return res.status(404).json({ error: "No unregistered audits for this email" });
  res.json({ email, total_audits: audits.length, audits });
}

// ------------------------------------------------------------- audits
// GET /api/admin/audits?page&limit&status&type=registered|guest&search&from&to
async function listAudits(req, res) {
  const { page, limit, offset } = getPagination(req.query);
  const where = {};

  if (req.query.status) where.status = req.query.status;
  if (req.query.type === "registered") where.user_id = { [Op.ne]: null };
  if (req.query.type === "guest") where.user_id = null;
  if (req.query.search) {
    const s = `%${req.query.search}%`;
    where[Op.or] = [{ target_url: { [Op.iLike]: s } }, { requester_email: { [Op.iLike]: s } }, { requester_name: { [Op.iLike]: s } }];
  }
  if (req.query.from || req.query.to) {
    where.created_at = {};
    if (req.query.from) where.created_at[Op.gte] = new Date(req.query.from);
    if (req.query.to) where.created_at[Op.lte] = new Date(req.query.to);
  }

  const { rows, count } = await Audit.findAndCountAll({
    where,
    attributes: [...AUDIT_LIST_ATTRS, "requester_name", "requester_email", "user_id"],
    include: [
      { model: User, as: "user", attributes: ["id", "email", "username"], required: false },
      { model: LighthouseRun, as: "lighthouseRuns", attributes: SCORE_ATTRS, required: false },
    ],
    order: [["created_at", "DESC"]],
    limit,
    offset,
    distinct: true,
  });

  const audits = rows.map((a) => ({ ...a.toJSON(), user_type: a.user_id ? "registered" : "guest" }));
  res.json({ audits, pagination: pageMeta(count, page, limit) });
}

// GET /api/admin/audits/:id
async function getAudit(req, res) {
  const audit = await Audit.findByPk(req.params.id, {
    attributes: { exclude: ["report_token"] },
    include: [
      { model: User, as: "user", attributes: ["id", "email", "username"], required: false },
      { model: LighthouseRun, as: "lighthouseRuns", attributes: { exclude: ["full_lhr", "network_requests", "main_thread_tasks", "screenshot_thumbnails"] } },
      { model: AuditPage, as: "pages", include: [{ model: LighthouseRun, as: "lighthouseRuns", attributes: ["id", "device_preset", "status", "performance_score", "accessibility_score", "best_practices_score", "seo_score", "fcp_ms", "lcp_ms", "tbt_ms", "cls", "total_byte_weight", "total_requests", "duration_ms"] }] },
      { model: AuditEvent, as: "events" },
      { model: EmailDelivery, as: "emailDeliveries" },
    ],
    order: [[{ model: AuditEvent, as: "events" }, "created_at", "ASC"]],
  });
  if (!audit) return res.status(404).json({ error: "Audit not found" });
  res.json(audit);
}

// DELETE /api/admin/audits/:id  (cascades to runs, items, events, emails)
async function deleteAudit(req, res) {
  const deleted = await Audit.destroy({ where: { id: req.params.id } });
  if (!deleted) return res.status(404).json({ error: "Audit not found" });
  res.json({ deleted: true, id: req.params.id });
}

module.exports = {
  getStats,
  listRegisteredUsers,
  getRegisteredUser,
  updateUserRole,
  deleteUser,
  listUnregisteredUsers,
  getUnregisteredUserAudits,
  listAudits,
  getAudit,
  deleteAudit,
};