// routes/index.js
const router = require("express").Router();

router.use("/auth", require("./auth.routes"));
router.use("/audits", require("./audit.routes"));
router.use("/reports", require("./report.routes"));
router.use("/blogs", require("./blog.routes"));
router.use("/inquiries", require("./inquiry.routes"));
router.use("/subscriptions", require("./subscription.routes"));
router.use("/admin", require("./admin.routes"));

module.exports = router;
