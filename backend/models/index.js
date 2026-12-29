// models/index.js
const sequelize = require("../config/database");

const User = require("./User");
const Audit = require("./Audit");
const AuditEvent = require("./AuditEvent");
const EmailDelivery = require("./EmailDelivery");
const LighthouseRun = require("./LighthouseRun");
const AuditPage = require("./AuditPage");
const LighthouseAuditItem = require("./LighthouseAuditItem");
const BlogPost = require("./BlogPost");
const PendingRegistration = require("./PendingRegistration");
const SubscriptionPlan = require("./SubscriptionPlan");
const Payment = require("./Payment");
const ContactInquiry = require("./ContactInquiry");
const GuestEmailChallenge = require("./GuestEmailChallenge");
const BlogLabel = require("./BlogLabel");

User.hasMany(Audit, { foreignKey: "user_id", as: "audits" });
Audit.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.belongsTo(SubscriptionPlan, { foreignKey: "subscription_plan_id", as: "subscriptionPlan" });
SubscriptionPlan.hasMany(User, { foreignKey: "subscription_plan_id", as: "subscribers" });

User.hasMany(Payment, { foreignKey: "user_id", as: "payments", onDelete: "CASCADE" });
Payment.belongsTo(User, { foreignKey: "user_id", as: "user" });
SubscriptionPlan.hasMany(Payment, { foreignKey: "plan_id", as: "payments" });
Payment.belongsTo(SubscriptionPlan, { foreignKey: "plan_id", as: "plan" });

Audit.hasMany(AuditEvent, { foreignKey: "audit_id", as: "events", onDelete: "CASCADE" });
AuditEvent.belongsTo(Audit, { foreignKey: "audit_id", as: "audit" });

Audit.hasMany(EmailDelivery, { foreignKey: "audit_id", as: "emailDeliveries", onDelete: "CASCADE" });
EmailDelivery.belongsTo(Audit, { foreignKey: "audit_id", as: "audit" });

Audit.hasMany(AuditPage, { foreignKey: "audit_id", as: "pages", onDelete: "CASCADE" });
AuditPage.belongsTo(Audit, { foreignKey: "audit_id", as: "audit" });

Audit.hasMany(LighthouseRun, { foreignKey: "audit_id", as: "lighthouseRuns", onDelete: "CASCADE" });
LighthouseRun.belongsTo(Audit, { foreignKey: "audit_id", as: "audit" });

AuditPage.hasMany(LighthouseRun, { foreignKey: "page_id", as: "lighthouseRuns", onDelete: "CASCADE" });
LighthouseRun.belongsTo(AuditPage, { foreignKey: "page_id", as: "page" });

LighthouseRun.hasMany(LighthouseAuditItem, { foreignKey: "run_id", as: "auditItems", onDelete: "CASCADE" });
LighthouseAuditItem.belongsTo(LighthouseRun, { foreignKey: "run_id", as: "run" });

User.hasMany(ContactInquiry, { foreignKey: "user_id", as: "inquiries", onDelete: "SET NULL" });
ContactInquiry.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.hasMany(BlogPost, { foreignKey: "author_id", as: "blogPosts", onDelete: "SET NULL" });
BlogPost.belongsTo(User, { foreignKey: "author_id", as: "author" });

module.exports = {
  sequelize,
  User,
  Audit,
  AuditEvent,
  EmailDelivery,
  LighthouseRun,
  AuditPage,
  LighthouseAuditItem,
  BlogPost,
  PendingRegistration,
  SubscriptionPlan,
  Payment,
  ContactInquiry,
  GuestEmailChallenge,
  BlogLabel,
};
