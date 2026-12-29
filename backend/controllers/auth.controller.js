// controllers/auth.controller.js
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { User, PendingRegistration } = require("../models");
const { hashPassword, verifyPassword } = require("../utils/password");
const { claimAuditsByVerifiedEmail, claimAuditByReportToken } = require("../services/claim.service");
const { sendOtpEmail } = require("../services/email.service");
const { resolveUserQuota, getDefaultPlan, assignPlanToUser } = require("../services/subscription.service");

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function issueToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, username: user.username || null },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

async function withQuota(user) {
  const quota = await resolveUserQuota(user);
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    email_verified_at: user.email_verified_at,
    ...quota,
  };
}

function publicUser(u) {
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    role: u.role,
    email_verified_at: u.email_verified_at,
  };
}

function hashOtp(otp) {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

// POST /api/auth/register  — send OTP; do NOT create the account yet
async function register(req, res) {
  const { email, password, username, marketing_opt_in, terms_accepted } = req.body;
  if (!email || !password || !terms_accepted) {
    return res.status(400).json({ error: "email, password and terms_accepted are required" });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }

  const existing = await User.findOne({ where: { email } });
  if (existing) return res.status(409).json({ error: "An account with this email already exists" });

  // Clear any previous pending challenge for this email
  await PendingRegistration.destroy({ where: { email } });

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const pending = await PendingRegistration.create({
    email: String(email).trim().toLowerCase(),
    username: username || null,
    password_hash: hashPassword(password),
    otp_hash: hashOtp(otp),
    expires_at: new Date(Date.now() + OTP_TTL_MS),
    marketing_opt_in: !!marketing_opt_in,
    terms_accepted_at: new Date(),
  });

  try {
    await sendOtpEmail(pending.email, otp, username);
  } catch (err) {
    console.error("OTP email failed:", err.message);
    // Keep challenge; surface OTP only in non-production so local/dev can continue
    const payload = {
      challengeId: pending.id,
      email: pending.email,
      message: "We created a verification challenge but could not send email. Check SMTP settings.",
      expiresInMinutes: 10,
    };
    if (process.env.NODE_ENV !== "production") payload.devOtp = otp;
    return res.status(201).json(payload);
  }

  res.status(201).json({
    challengeId: pending.id,
    email: pending.email,
    message: "OTP sent to your email. Enter it to finish creating your account.",
    expiresInMinutes: 10,
  });
}

// POST /api/auth/verify-otp  body: { challengeId, otp }
async function verifyOtp(req, res) {
  const { challengeId, otp } = req.body;
  if (!challengeId || !otp) {
    return res.status(400).json({ error: "challengeId and otp are required" });
  }

  const pending = await PendingRegistration.findByPk(challengeId);
  if (!pending) return res.status(404).json({ error: "Verification challenge not found or already used" });
  if (pending.expires_at < new Date()) {
    await pending.destroy();
    return res.status(400).json({ error: "OTP expired. Please register again." });
  }
  if (pending.attempts >= MAX_OTP_ATTEMPTS) {
    await pending.destroy();
    return res.status(429).json({ error: "Too many incorrect attempts. Please register again." });
  }

  if (hashOtp(otp) !== pending.otp_hash) {
    pending.attempts += 1;
    await pending.save();
    return res.status(400).json({ error: "Invalid OTP" });
  }

  const existing = await User.findOne({ where: { email: pending.email } });
  if (existing) {
    await pending.destroy();
    return res.status(409).json({ error: "An account with this email already exists" });
  }

  const user = await User.create({
    email: pending.email,
    username: pending.username,
    password_hash: pending.password_hash,
    auth_provider: "password",
    role: "user",
    marketing_opt_in: pending.marketing_opt_in,
    terms_accepted_at: pending.terms_accepted_at,
    email_verified_at: new Date(),
  });

  const defaultPlan = await getDefaultPlan();
  if (defaultPlan) await assignPlanToUser(user.id, defaultPlan.id);

  await pending.destroy();
  const claimedCount = await claimAuditsByVerifiedEmail(user.id, user.email);
  const fresh = await User.findByPk(user.id);

  res.status(201).json({
    verified: true,
    claimedAudits: claimedCount,
    authToken: issueToken(fresh),
    user: await withQuota(fresh),
  });
}

// POST /api/auth/resend-otp  body: { challengeId }
async function resendOtp(req, res) {
  const { challengeId } = req.body;
  const pending = await PendingRegistration.findByPk(challengeId);
  if (!pending) return res.status(404).json({ error: "Verification challenge not found" });
  if (pending.expires_at < new Date()) {
    await pending.destroy();
    return res.status(400).json({ error: "OTP expired. Please register again." });
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  pending.otp_hash = hashOtp(otp);
  pending.expires_at = new Date(Date.now() + OTP_TTL_MS);
  pending.attempts = 0;
  await pending.save();

  try {
    await sendOtpEmail(pending.email, otp, pending.username);
  } catch (err) {
    const payload = { message: "Could not resend OTP email.", expiresInMinutes: 10 };
    if (process.env.NODE_ENV !== "production") payload.devOtp = otp;
    return res.status(200).json(payload);
  }

  res.json({ message: "A new OTP was sent to your email.", expiresInMinutes: 10 });
}

// Legacy token verify kept for old clients — maps to same verified outcome if user exists
async function verifyEmail(req, res) {
  const { token } = req.body;
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(400).json({ error: "Invalid or expired verification token" });
  }
  if (payload.purpose !== "verify_email") {
    return res.status(400).json({ error: "Invalid token purpose" });
  }

  const user = await User.findByPk(payload.sub);
  if (!user) return res.status(404).json({ error: "User not found" });

  user.email_verified_at = new Date();
  user.updated_at = new Date();
  await user.save();

  const claimedCount = await claimAuditsByVerifiedEmail(user.id, user.email);
  res.json({ verified: true, claimedAudits: claimedCount, authToken: issueToken(user), user: await withQuota(user) });
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = email ? await User.findOne({ where: { email } }) : null;
  if (!user || user.deleted_at || !verifyPassword(password || "", user.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  if (!user.email_verified_at) {
    return res.status(403).json({ error: "Please verify your email with the OTP before signing in." });
  }
  user.last_login_at = new Date();
  await user.save();
  res.json({ authToken: issueToken(user), user: await withQuota(user) });
}

async function me(req, res) {
  const user = await User.findByPk(req.user.sub);
  if (!user || user.deleted_at) return res.status(404).json({ error: "User not found" });
  res.json({ user: await withQuota(user) });
}

async function claimByReportToken(req, res) {
  const { report_token } = req.body;
  try {
    const auditRow = await claimAuditByReportToken(req.user.sub, report_token);
    res.json({ claimed: true, auditId: auditRow.id });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

module.exports = {
  register,
  verifyOtp,
  resendOtp,
  verifyEmail,
  login,
  me,
  claimByReportToken,
};
