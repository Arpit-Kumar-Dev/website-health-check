// services/subscription.service.js
const { SubscriptionPlan, User, Audit } = require("../models");

const DEFAULT_PLANS = [
  {
    name: "Free",
    slug: "free",
    price_inr: 0,
    audit_limit: 3,
    badge_color: "#83939a",
    description: "Get started with essential website audits.",
    is_default: true,
    sort_order: 1,
    features: [
      "3 website audits",
      "Full-site crawl",
      "Mobile + desktop Lighthouse",
      "Shareable report link",
    ],
  },
  {
    name: "Silver",
    slug: "silver",
    price_inr: 150,
    audit_limit: 200,
    badge_color: "#a8b4c0",
    description: "For growing teams that need volume and analytics.",
    is_default: false,
    sort_order: 2,
    features: [
      "200 website audits",
      "Analytics features",
      "Full-site crawl",
      "Priority report history",
      "Email support",
    ],
  },
  {
    name: "Gold",
    slug: "gold",
    price_inr: 499,
    audit_limit: null,
    badge_color: "#f7b928",
    description: "Everything unlocked, including AI recommendations.",
    is_default: false,
    sort_order: 3,
    features: [
      "Unlimited audits",
      "AI recommendations",
      "Analytics features",
      "All Silver benefits",
      "All subscription features",
      "Priority support",
    ],
  },
];

async function ensureDefaultPlans() {
  // Rename legacy "diamond" plan to Silver if it exists
  const diamond = await SubscriptionPlan.findOne({ where: { slug: "diamond" } });
  if (diamond) {
    diamond.name = "Silver";
    diamond.slug = "silver";
    diamond.price_inr = diamond.price_inr || 150;
    diamond.audit_limit = diamond.audit_limit ?? 200;
    diamond.features = Array.isArray(diamond.features) && diamond.features.length
      ? diamond.features
      : DEFAULT_PLANS.find((p) => p.slug === "silver").features;
    diamond.updated_at = new Date();
    await diamond.save();
    console.log('Renamed plan "diamond" → "silver"');
  }

  const count = await SubscriptionPlan.count();
  if (count === 0) {
    for (const plan of DEFAULT_PLANS) {
      await SubscriptionPlan.create(plan);
    }
    console.log("Seeded default subscription plans: Free, Silver, Gold");
    return;
  }

  // Ensure core plans exist (idempotent) without overwriting admin edits to price/features
  for (const def of DEFAULT_PLANS) {
    const existing = await SubscriptionPlan.findOne({ where: { slug: def.slug } });
    if (!existing) {
      await SubscriptionPlan.create(def);
      console.log(`Added missing plan: ${def.name}`);
    }
  }
}

async function getDefaultPlan() {
  return (
    (await SubscriptionPlan.findOne({ where: { is_default: true, is_active: true } })) ||
    (await SubscriptionPlan.findOne({ where: { slug: "free" } }))
  );
}

async function resolveUserQuota(user) {
  let plan = null;
  if (user.subscription_plan_id) {
    plan = await SubscriptionPlan.findByPk(user.subscription_plan_id);
  }
  if (!plan) plan = await getDefaultPlan();

  const audit_count = await Audit.count({ where: { user_id: user.id } });
  const audit_limit = user.role === "admin" ? null : plan?.audit_limit ?? 3;
  const audits_remaining = audit_limit == null ? null : Math.max(0, audit_limit - audit_count);

  return {
    plan: plan
      ? {
          id: plan.id,
          name: plan.name,
          slug: plan.slug,
          price_inr: plan.price_inr,
          audit_limit: plan.audit_limit,
          features: plan.features || [],
          badge_color: plan.badge_color,
        }
      : null,
    audit_count,
    audit_limit,
    audits_remaining,
  };
}

async function assignPlanToUser(userId, planId) {
  const user = await User.findByPk(userId);
  if (!user) throw new Error("User not found");
  user.subscription_plan_id = planId;
  user.subscription_started_at = new Date();
  user.updated_at = new Date();
  await user.save();
  return user;
}

module.exports = {
  ensureDefaultPlans,
  getDefaultPlan,
  resolveUserQuota,
  assignPlanToUser,
  DEFAULT_PLANS,
};
