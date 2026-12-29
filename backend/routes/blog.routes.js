// routes/blog.routes.js  (public - mounted at /api/blogs)
const router = require("express").Router();
const { requireAuth } = require("../middlewares/auth");
const {
  listPublished, listCategories, getBySlug, listNotifications, markNotificationsRead,
} = require("../controllers/blog.controller");

router.get("/", listPublished);
router.get("/categories", listCategories); // must be before /:slug
router.get("/notifications", requireAuth, listNotifications);
router.post("/notifications/read", requireAuth, markNotificationsRead);
router.get("/:slug", getBySlug);

module.exports = router;
