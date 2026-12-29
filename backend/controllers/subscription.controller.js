// controllers/subscription.controller.js
const crypto = require("crypto");
const { Op } = require("sequelize");
const { SubscriptionPlan, Payment, User } = require("../models");
const { assignPlanToUser, resolveUserQuota } = require("../services/subscription.service");
const { getPagination, pageMeta } = require("../utils/pagination");

function getRazorpay() {
  const key = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key || !secret) return null;
  // Lazy require so the server still boots without keys
  // eslint-disable-next-line global-require
  const Razorpay = require("razorpay");
  return new Razorpay({ key_id: key, key_secret: secret });
}

// GET /api/subscriptions/plans
async function listPublicPlans(_req, res) {
  const plans = await SubscriptionPlan.findAll({
    where: { is_active: true },
    order: [["sort_order", "ASC"], ["price_inr", "ASC"]],
  });
  res.json({
    plans,
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || null,
  });
}

// POST /api/subscriptions/checkout  { planId }
async function createCheckout(req, res) {
  const { planId } = req.body;
  const plan = await SubscriptionPlan.findOne({ where: { id: planId, is_active: true } });
  if (!plan) return res.status(404).json({ error: "Plan not found" });
  if (plan.price_inr <= 0) {
    await assignPlanToUser(req.user.sub, plan.id);
    const user = await User.findByPk(req.user.sub);
    const quota = await resolveUserQuota(user);
    return res.json({ free: true, user: { ...quota, id: user.id, email: user.email, username: user.username, role: user.role } });
  }

  const razorpay = getRazorpay();
  if (!razorpay) {
    return res.status(503).json({
      error: "Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the backend .env.",
    });
  }

  const order = await razorpay.orders.create({
    amount: plan.price_inr * 100,
    currency: "INR",
    receipt: `plan_${plan.slug}_${Date.now()}`.slice(0, 40),
    notes: { user_id: req.user.sub, plan_id: plan.id, plan_slug: plan.slug },
  });

  const payment = await Payment.create({
    user_id: req.user.sub,
    plan_id: plan.id,
    amount_inr: plan.price_inr,
    razorpay_order_id: order.id,
    status: "created",
    raw_response: order,
  });

  res.json({
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
    paymentId: payment.id,
    plan: { id: plan.id, name: plan.name, price_inr: plan.price_inr },
  });
}

// POST /api/subscriptions/verify  { razorpay_order_id, razorpay_payment_id, razorpay_signature }
async function verifyPayment(req, res) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: "Missing Razorpay payment fields" });
  }

  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return res.status(503).json({ error: "Razorpay is not configured" });

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (expected !== razorpay_signature) {
    return res.status(400).json({ error: "Invalid payment signature" });
  }

  const payment = await Payment.findOne({
    where: { razorpay_order_id, user_id: req.user.sub },
  });
  if (!payment) return res.status(404).json({ error: "Payment not found" });

  payment.razorpay_payment_id = razorpay_payment_id;
  payment.razorpay_signature = razorpay_signature;
  payment.status = "paid";
  payment.paid_at = new Date();
  await payment.save();

  await assignPlanToUser(req.user.sub, payment.plan_id);
  const user = await User.findByPk(req.user.sub);
  const quota = await resolveUserQuota(user);

  res.json({
    verified: true,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      email_verified_at: user.email_verified_at,
      ...quota,
    },
  });
}

// ----------------- admin -----------------
async function adminListPlans(req, res) {
  const { page, limit, offset } = getPagination(req.query, 20, 100);
  const where = {};
  if (req.query.active === "true") where.is_active = true;
  if (req.query.active === "false") where.is_active = false;
  const { rows, count } = await SubscriptionPlan.findAndCountAll({
    where,
    order: [["sort_order", "ASC"], ["created_at", "DESC"]],
    limit,
    offset,
  });
  res.json({ plans: rows, pagination: pageMeta(count, page, limit) });
}

async function adminCreatePlan(req, res) {
  const {
    name, slug, price_inr, audit_limit, features, badge_color,
    description, is_active = true, is_default = false, sort_order = 0,
  } = req.body;
  if (!name || !slug) return res.status(400).json({ error: "name and slug are required" });

  if (is_default) {
    await SubscriptionPlan.update({ is_default: false }, { where: { is_default: true } });
  }

  const plan = await SubscriptionPlan.create({
    name,
    slug: String(slug).toLowerCase().replace(/\s+/g, "-"),
    price_inr: Number(price_inr) || 0,
    audit_limit: audit_limit === "" || audit_limit === undefined ? null : Number(audit_limit),
    features: Array.isArray(features) ? features : String(features || "").split("\n").map((s) => s.trim()).filter(Boolean),
    badge_color: badge_color || "#ff2d4b",
    description: description || null,
    is_active: Boolean(is_active),
    is_default: Boolean(is_default),
    sort_order: Number(sort_order) || 0,
    updated_at: new Date(),
  });
  res.status(201).json(plan);
}

async function adminUpdatePlan(req, res) {
  const plan = await SubscriptionPlan.findByPk(req.params.id);
  if (!plan) return res.status(404).json({ error: "Plan not found" });

  const fields = ["name", "slug", "badge_color", "description", "is_active", "sort_order"];
  for (const f of fields) if (req.body[f] !== undefined) plan[f] = req.body[f];
  if (req.body.price_inr !== undefined) plan.price_inr = Number(req.body.price_inr) || 0;
  if (req.body.audit_limit !== undefined) {
    plan.audit_limit = req.body.audit_limit === "" || req.body.audit_limit === null
      ? null
      : Number(req.body.audit_limit);
  }
  if (req.body.features !== undefined) {
    plan.features = Array.isArray(req.body.features)
      ? req.body.features
      : String(req.body.features || "").split("\n").map((s) => s.trim()).filter(Boolean);
  }
  if (req.body.is_default === true) {
    await SubscriptionPlan.update({ is_default: false }, { where: { id: { [Op.ne]: plan.id } } });
    plan.is_default = true;
  } else if (req.body.is_default === false) {
    plan.is_default = false;
  }
  plan.updated_at = new Date();
  await plan.save();
  res.json(plan);
}

async function adminDeletePlan(req, res) {
  const plan = await SubscriptionPlan.findByPk(req.params.id);
  if (!plan) return res.status(404).json({ error: "Plan not found" });
  if (plan.is_default) return res.status(400).json({ error: "Cannot delete the default plan" });
  const users = await User.count({ where: { subscription_plan_id: plan.id } });
  if (users > 0) return res.status(400).json({ error: "Plan has active subscribers. Deactivate it instead." });
  await plan.destroy();
  res.json({ deleted: true });
}

module.exports = {
  listPublicPlans,
  createCheckout,
  verifyPayment,
  adminListPlans,
  adminCreatePlan,
  adminUpdatePlan,
  adminDeletePlan,
};
