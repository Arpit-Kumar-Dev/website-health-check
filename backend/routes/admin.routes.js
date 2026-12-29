// routes/admin.routes.js  (mounted at /api/admin, every route requires an admin)
const router = require("express").Router();
const { requireAdmin } = require("../middlewares/auth");
const admin = require("../controllers/admin.controller");
const blog = require("../controllers/blog.controller");
const sub = require("../controllers/subscription.controller");
const inquiry = require("../controllers/inquiry.controller");

router.use(requireAdmin);

// Dashboard
router.get("/dashboard/stats", admin.getStats);

// Registered users
router.get("/users/registered", admin.listRegisteredUsers);
router.get("/users/registered/:id", admin.getRegisteredUser);
router.patch("/users/registered/:id/role", admin.updateUserRole);
router.delete("/users/registered/:id", admin.deleteUser);

// Unregistered (guest) users
router.get("/users/unregistered", admin.listUnregisteredUsers);
router.get("/users/unregistered/audits", admin.getUnregisteredUserAudits);

// Audits (all users + guests, with pasted URLs)
router.get("/audits", admin.listAudits);
router.get("/audits/:id", admin.getAudit);
router.delete("/audits/:id", admin.deleteAudit);

// Blogs
router.get("/blogs", blog.adminList);
router.get("/blogs/labels", blog.adminLabels);
router.post("/blogs/labels", blog.adminRememberLabel);
router.delete("/blogs/labels", blog.adminForgetLabel);
router.post("/blogs", blog.adminCreate);
router.get("/blogs/:id", blog.adminGet);
router.put("/blogs/:id", blog.adminUpdate);
router.patch("/blogs/:id/status", blog.adminSetStatus);
router.delete("/blogs/:id", blog.adminDelete);

// Contact queries from users who hit their audit limit
router.get("/inquiries", inquiry.adminList);
router.patch("/inquiries/:id/status", inquiry.adminUpdateStatus);

// Subscription plans
router.get("/plans", sub.adminListPlans);
router.post("/plans", sub.adminCreatePlan);
router.put("/plans/:id", sub.adminUpdatePlan);
router.delete("/plans/:id", sub.adminDeletePlan);

module.exports = router;
