// controllers/audit.controller.js
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { Audit, AuditPage, LighthouseRun, LighthouseAuditItem, GuestEmailChallenge } = require("../models");
const { normalizeUrl, assertPublicTarget, assertReachableUrl } = require("../utils/url");
const { generateReportToken } = require("../utils/token");
const { processAudit } = require("../services/audit.service");

// Heavy columns never returned by the public/user API.
const RUN_LIGHT_EXCLUDE = ["full_lhr", "network_requests", "main_thread_tasks", "screenshot_thumbnails", "final_screenshot_url"];

// An audit can be read by: its owner, an admin, or anyone holding its report_token
// (?token=... or x-report-token header) - that is the guest link sent by email.
async function canAccess(req, audit) {
  const token = req.query.token || req.headers["x-report-token"];
  if (token && token === audit.report_token) {
    if (!audit.report_token_expires_at || audit.report_token_expires_at > new Date()) return true;
  }
  if (req.user && (req.user.sub === audit.user_id || req.user.role === "admin")) return true;
  return false;
}

// POST /api/audits - "Start Audit" (guest or logged in)
async function createAudit(req, res) {
  let {
    name, email, url, consent_accepted,
    utm_source, utm_medium, utm_campaign,
    audit_type = "standard",
    device_type = "both",
    crawl_pages = true,
    max_pages = Number(process.env.DEFAULT_MAX_PAGES || 25),
  } = req.body;

  // Logged-in users: pull identity from the session profile
  if (req.user?.sub) {
    const user = await require("../models").User.findByPk(req.user.sub);
    if (!user || user.deleted_at) return res.status(401).json({ error: "Authentication required" });

    if (user.role !== "admin") {
      const { resolveUserQuota } = require("../services/subscription.service");
      const quota = await resolveUserQuota(user);
      if (quota.audit_limit != null && quota.audit_count >= quota.audit_limit) {
        return res.status(403).json({
          error: `Your ${quota.plan?.name || "Free"} plan allows ${quota.audit_limit} audits. Upgrade to continue.`,
          audit_count: quota.audit_count,
          audit_limit: quota.audit_limit,
          plan: quota.plan,
        });
      }
    }

    name = name || user.username || user.email.split("@")[0];
    email = email || user.email;
  }

  if (!name || !email || !url || !consent_accepted) {
    return res.status(400).json({ error: "name, email, url and consent_accepted are required" });
  }

  if (!req.user?.sub) {
    const proof = req.body.guest_proof;
    if (!proof) return res.status(403).json({ error: "Verify your email before starting a guest audit." });
    try {
      const payload = jwt.verify(proof, process.env.JWT_SECRET);
      if (payload.purpose !== "guest_audit" || String(payload.email).toLowerCase() !== String(email).toLowerCase()) {
        return res.status(403).json({ error: "Email verification does not match this address." });
      }
    } catch {
      return res.status(403).json({ error: "Email verification expired. Request a new code." });
    }
  }

  let normalizedUrl, hostname;
  try {
    ({ normalizedUrl, hostname } = normalizeUrl(url));
    await assertPublicTarget(hostname);
    await assertReachableUrl(normalizedUrl);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const safeMaxPages = Math.max(1, Math.min(Number(max_pages) || 25, Number(process.env.MAX_CRAWL_PAGES || 50)));
  const safeAuditType = ["standard", "quick", "custom"].includes(audit_type) ? audit_type : "standard";
  const safeDeviceType = safeAuditType === "quick"
    ? "mobile"
    : (["mobile", "desktop", "both"].includes(device_type) ? device_type : "both");
  const safeCrawlPages = safeAuditType === "quick" ? false : Boolean(crawl_pages);

  const auditRow = await Audit.create({
    user_id: req.user?.sub || null,
    requester_name: name,
    requester_email: email,
    target_url: url,
    normalized_url: normalizedUrl,
    hostname,
    scope: {
      lighthouse: true,
      audit_type: safeAuditType,
      device_type: safeDeviceType,
      crawl_pages: safeCrawlPages,
      max_pages: safeMaxPages,
      crawl_same_origin: true,
    },
    status: "queued",
    consent_accepted: !!consent_accepted,
    report_token: generateReportToken(),
    report_token_expires_at: new Date(Date.now() + (Number(process.env.REPORT_TOKEN_TTL_DAYS) || 30) * 86400000),
    retention_until: req.user
      ? null
      : new Date(Date.now() + (Number(process.env.GUEST_RETENTION_DAYS) || 30) * 86400000),
    ip_address: req.ip,
    user_agent: req.headers["user-agent"] || null,
    referrer: req.headers["referer"] || null,
    utm_source: utm_source || null,
    utm_medium: utm_medium || null,
    utm_campaign: utm_campaign || null,
  });

  // Runs in the background. For production, replace with a real queue (BullMQ/SQS).
  processAudit(auditRow.id).catch((err) => console.error(`Audit ${auditRow.id} failed:`, err.message));

  res.status(202).json({ auditId: auditRow.id, status: auditRow.status, reportToken: auditRow.report_token });
}

// GET /api/audits/:id/status - progress polling (only non-sensitive fields)
async function getAuditStatus(req, res) {
  const auditRow = await Audit.findByPk(req.params.id, {
    attributes: ["id", "status", "progress_percent", "failed_stage", "error_message", "lighthouse_status", "created_at", "started_at", "completed_at", "scope"],
  });
  if (!auditRow) return res.status(404).json({ error: "Audit not found" });
  const pageStats = await AuditPage.findAll({ where: { audit_id: auditRow.id }, attributes: ["crawl_status"] });
  const discoveredPages = pageStats.length;
  const completedPages = pageStats.filter((p) => p.crawl_status === "crawled").length;
  const failedPages = pageStats.filter((p) => p.crawl_status === "failed").length;
  res.json({ ...auditRow.toJSON(), page_stats: { discovered: discoveredPages, completed: completedPages, failed: failedPages } });
}

// GET /api/audits/:id - summary + performance data
async function getAuditDetail(req, res) {
  const auditRow = await Audit.findByPk(req.params.id, {
    include: [
      { model: LighthouseRun, as: "lighthouseRuns", attributes: { exclude: RUN_LIGHT_EXCLUDE } },
      {
        model: AuditPage,
        as: "pages",
        include: [{ model: LighthouseRun, as: "lighthouseRuns", attributes: ["id", "device_preset", "status", "performance_score", "accessibility_score", "best_practices_score", "seo_score", "fcp_ms", "lcp_ms", "tbt_ms", "cls", "total_byte_weight", "total_requests", "duration_ms"] }],
        order: [["order_index", "ASC"]],
      },
    ],
  });
  if (!auditRow) return res.status(404).json({ error: "Audit not found" });
  if (!(await canAccess(req, auditRow))) return res.status(403).json({ error: "Access denied" });

  const json = auditRow.toJSON();
  delete json.report_token; // never echo the token back
  res.json(json);
}

// GET /api/audits/:id/issues - failing checks ranked by savings
async function getAuditIssues(req, res) {
  const auditRow = await Audit.findByPk(req.params.id, { attributes: ["id", "user_id", "report_token", "report_token_expires_at"] });
  if (!auditRow) return res.status(404).json({ error: "Audit not found" });
  if (!(await canAccess(req, auditRow))) return res.status(403).json({ error: "Access denied" });

  const runs = await LighthouseRun.findAll({
    where: { audit_id: auditRow.id },
    attributes: ["id", "device_preset", "page_id"],
    include: [{ model: AuditPage, as: "page", attributes: ["path", "url", "title"] }],
  });
  const deviceByRun = Object.fromEntries(runs.map((r) => [r.id, r.device_preset]));
  const pageByRun = Object.fromEntries(runs.map((r) => [r.id, r.page]));

  const items = await LighthouseAuditItem.findAll({
    where: { run_id: runs.map((r) => r.id), is_failed: true },
    attributes: { exclude: ["details", "warnings"] },
    order: [["savings_ms", "DESC NULLS LAST"], ["savings_bytes", "DESC NULLS LAST"]],
  });

  res.json({
    issues: items.map((i) => ({
      ...i.toJSON(),
      device_preset: deviceByRun[i.run_id],
      path: pageByRun[i.run_id]?.path || null,
      page_title: pageByRun[i.run_id]?.title || null,
    })),
  });
}

// GET /api/audits/:id/pages - paginated pages inside an audit
async function listAuditPages(req, res) {
  const auditRow = await Audit.findByPk(req.params.id, {
    attributes: ["id", "user_id", "report_token", "report_token_expires_at"],
  });
  if (!auditRow) return res.status(404).json({ error: "Audit not found" });
  if (!(await canAccess(req, auditRow))) return res.status(403).json({ error: "Access denied" });

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
  const { count, rows } = await AuditPage.findAndCountAll({
    where: { audit_id: auditRow.id },
    include: [{ model: LighthouseRun, as: "lighthouseRuns", attributes: ["id", "device_preset", "status", "performance_score", "accessibility_score", "best_practices_score", "seo_score", "fcp_ms", "lcp_ms", "tbt_ms", "cls", "total_byte_weight", "total_requests", "duration_ms"] }],
    order: [["order_index", "ASC"]],
    limit,
    offset: (page - 1) * limit,
    distinct: true,
  });

  res.json({ pages: rows, pagination: { total: count, page, limit, totalPages: Math.ceil(count / limit) } });
}

// GET /api/audits/:id/pages/:pageId - page-specific detail
async function getAuditPage(req, res) {
  const auditRow = await Audit.findByPk(req.params.id, {
    attributes: ["id", "user_id", "report_token", "report_token_expires_at"],
  });
  if (!auditRow) return res.status(404).json({ error: "Audit not found" });
  if (!(await canAccess(req, auditRow))) return res.status(403).json({ error: "Access denied" });

  const page = await AuditPage.findOne({
    where: { id: req.params.pageId, audit_id: auditRow.id },
    include: [{ model: LighthouseRun, as: "lighthouseRuns", attributes: { exclude: RUN_LIGHT_EXCLUDE } }],
  });
  if (!page) return res.status(404).json({ error: "Audit page not found" });
  res.json(page);
}

// GET /api/audits - history for the logged-in user
async function listAudits(req, res) {
  const audits = await Audit.findAll({
    where: { user_id: req.user.sub },
    attributes: { exclude: ["report_token", "ip_address", "user_agent"] },
    include: [{ model: LighthouseRun, as: "lighthouseRuns", attributes: ["device_preset", "performance_score", "accessibility_score", "best_practices_score", "seo_score"] }],
    order: [["created_at", "DESC"]],
  });
  res.json({ audits });
}

function hashOtp(otp) {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

function asPercent(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  const n = Number(value);
  return n <= 1 ? Math.round(n * 100) : Math.round(n);
}

// POST /api/audits/guest-otp  { email, name }
async function requestGuestOtp(req, res) {
  const email = String(req.body.email || "").trim().toLowerCase();
  const name = String(req.body.name || "").trim();
  if (!email || !name) return res.status(400).json({ error: "Name and email are required" });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email" });

  await GuestEmailChallenge.destroy({ where: { email } });
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const challenge = await GuestEmailChallenge.create({
    email,
    name,
    otp_hash: hashOtp(otp),
    expires_at: new Date(Date.now() + 10 * 60 * 1000),
  });

  try {
    await require("../services/email.service").sendOtpEmail(email, otp, name, "guest");
  } catch (err) {
    console.error("Guest OTP email failed:", err.message);
    return res.status(502).json({ error: "We could not send the code to that email. Check the address and try again." });
  }

  res.json({ challengeId: challenge.id, sent: true });
}

// POST /api/audits/guest-otp/verify  { challengeId, otp }
async function verifyGuestOtp(req, res) {
  const { challengeId, otp } = req.body;
  const challenge = await GuestEmailChallenge.findByPk(challengeId);
  if (!challenge) return res.status(404).json({ error: "Verification expired. Request a new code." });
  if (challenge.expires_at < new Date()) return res.status(400).json({ error: "That code expired. Request a new one." });
  if (challenge.attempts >= 5) return res.status(429).json({ error: "Too many attempts. Request a new code." });
  if (hashOtp(otp) !== challenge.otp_hash) {
    challenge.attempts += 1;
    await challenge.save();
    return res.status(400).json({ error: "Incorrect code" });
  }
  challenge.verified_at = new Date();
  await challenge.save();
  const guest_proof = jwt.sign(
    { email: challenge.email, name: challenge.name, purpose: "guest_audit" },
    process.env.JWT_SECRET,
    { expiresIn: "30m" }
  );
  res.json({ guest_proof, email: challenge.email, name: challenge.name });
}

// GET /api/reports/:token — public single-page report, no dashboard session
async function getPublicReport(req, res) {
  const audit = await Audit.findOne({
    where: { report_token: req.params.token },
    attributes: ["id", "hostname", "target_url", "final_url", "status", "requester_name", "completed_at", "created_at", "report_token_expires_at", "error_message"],
  });
  if (!audit) return res.status(404).json({ error: "Report not found" });
  if (audit.report_token_expires_at && audit.report_token_expires_at < new Date()) {
    return res.status(410).json({ error: "This report link has expired" });
  }

  const runs = await LighthouseRun.findAll({
    where: { audit_id: audit.id },
    attributes: ["id", "device_preset", "performance_score", "accessibility_score", "best_practices_score", "seo_score", "status", "final_url"],
  });
  const pages = await AuditPage.findAll({
    where: { audit_id: audit.id },
    attributes: ["id", "url", "title", "path", "crawl_status"],
    order: [["order_index", "ASC"]],
    limit: 12,
  });
  const runIds = runs.map((r) => r.id);
  const issueRows = runIds.length
    ? await LighthouseAuditItem.findAll({
      where: { run_id: runIds, is_failed: true },
      attributes: ["title", "description", "score"],
      limit: 24,
      order: [["score", "ASC"]],
    })
    : [];
  const seen = new Set();
  const issues = [];
  for (const item of issueRows) {
    if (!item.title || seen.has(item.title)) continue;
    seen.add(item.title);
    issues.push({ title: item.title, description: item.description });
    if (issues.length >= 8) break;
  }

  const bucket = (preset) => {
    const rows = runs.filter((r) => r.device_preset === preset && r.performance_score != null);
    if (!rows.length) return null;
    const mean = (key) => asPercent(rows.reduce((s, r) => s + Number(r[key] || 0), 0) / rows.length);
    return {
      performance: mean("performance_score"),
      accessibility: mean("accessibility_score"),
      bestPractices: mean("best_practices_score"),
      seo: mean("seo_score"),
    };
  };

  res.json({
    audit,
    mobile: bucket("mobile"),
    desktop: bucket("desktop"),
    pages,
    issues: issues,
  });
}

module.exports = {
  createAudit, getAuditStatus, getAuditDetail, getAuditIssues, listAuditPages, getAuditPage, listAudits,
  requestGuestOtp, verifyGuestOtp, getPublicReport,
};
