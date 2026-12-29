// routes/auth.routes.js
const router = require("express").Router();
const { requireAuth } = require("../middlewares/auth");
const {
  register,
  verifyOtp,
  resendOtp,
  verifyEmail,
  login,
  me,
} = require("../controllers/auth.controller");

router.post("/register", register);
router.post("/verify-otp", verifyOtp);
router.post("/resend-otp", resendOtp);
router.post("/verify-email", verifyEmail);
router.post("/login", login);
router.get("/me", requireAuth, me);

module.exports = router;
