// models/AuditPage.js
// One row per discovered page within an audit. Pages are same-origin by default.
const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const AuditPage = sequelize.define(
  "AuditPage",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    audit_id: { type: DataTypes.UUID, allowNull: false },
    parent_page_id: { type: DataTypes.UUID, allowNull: true },
    url: { type: DataTypes.TEXT, allowNull: false },
    normalized_url: { type: DataTypes.TEXT, allowNull: false },
    path: { type: DataTypes.TEXT, allowNull: false },
    title: { type: DataTypes.TEXT, allowNull: true },
    depth: { type: DataTypes.INTEGER, defaultValue: 0 },
    order_index: { type: DataTypes.INTEGER, defaultValue: 0 },
    crawl_status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "pending",
      validate: { isIn: [["pending", "crawled", "skipped", "failed"]] },
    },
    http_status: { type: DataTypes.INTEGER, allowNull: true },
    content_type: { type: DataTypes.TEXT, allowNull: true },
    canonical_url: { type: DataTypes.TEXT, allowNull: true },
    discovered_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    crawled_at: { type: DataTypes.DATE, allowNull: true },
    error_message: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  {
    tableName: "audit_pages",
    timestamps: false,
    indexes: [
      { fields: ["audit_id"] },
      { unique: true, fields: ["audit_id", "normalized_url"] },
      { fields: ["audit_id", "crawl_status"] },
    ],
  }
);

module.exports = AuditPage;
