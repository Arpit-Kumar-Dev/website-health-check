// models/SubscriptionPlan.js
const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SubscriptionPlan = sequelize.define(
  "SubscriptionPlan",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    name: { type: DataTypes.STRING, allowNull: false },
    slug: { type: DataTypes.STRING, allowNull: false, unique: true },
    price_inr: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    // null = unlimited
    audit_limit: { type: DataTypes.INTEGER, allowNull: true, defaultValue: 3 },
    features: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    badge_color: { type: DataTypes.STRING, defaultValue: "#ff2d4b" },
    description: { type: DataTypes.TEXT, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_default: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { tableName: "subscription_plans", timestamps: false }
);

module.exports = SubscriptionPlan;
