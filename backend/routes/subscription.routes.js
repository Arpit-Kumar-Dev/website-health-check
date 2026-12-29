// routes/subscription.routes.js
const router = require("express").Router();
const { optionalAuth, requireAuth, requireAdmin } = require("../middlewares/auth");
const sub = require("../controllers/subscription.controller");

router.get("/plans", optionalAuth, sub.listPublicPlans);
router.post("/checkout", requireAuth, sub.createCheckout);
router.post("/verify", requireAuth, sub.verifyPayment);

module.exports = router;
