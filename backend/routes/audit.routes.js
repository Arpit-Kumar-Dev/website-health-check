// routes/audit.routes.js
const router = require("express").Router();
const { optionalAuth, requireAuth } = require("../middlewares/auth");
const { createAudit, getAuditStatus, getAuditDetail, getAuditIssues, listAuditPages, getAuditPage, listAudits, requestGuestOtp, verifyGuestOtp } = require("../controllers/audit.controller");
const { claimByReportToken } = require("../controllers/auth.controller");

router.post("/guest-otp", requestGuestOtp);
router.post("/guest-otp/verify", verifyGuestOtp);
router.post("/", optionalAuth, createAudit);
router.get("/", requireAuth, listAudits);
router.post("/claim", requireAuth, claimByReportToken);
router.get("/:id/status", getAuditStatus);
router.get("/:id/issues", optionalAuth, getAuditIssues);
router.get("/:id/pages", optionalAuth, listAuditPages);
router.get("/:id/pages/:pageId", optionalAuth, getAuditPage);
router.get("/:id", optionalAuth, getAuditDetail);

module.exports = router;
