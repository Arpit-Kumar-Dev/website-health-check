// models/LighthouseAuditItem.js
// Every individual Lighthouse audit/check belonging to a run.

const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const LighthouseAuditItem = sequelize.define(
  "LighthouseAuditItem",
  {
    id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },

    run_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    category: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    group_name: DataTypes.TEXT,

    lh_audit_id: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    title: DataTypes.TEXT,
    description: DataTypes.TEXT,
    score: DataTypes.DECIMAL(4, 3),
    score_display_mode: DataTypes.TEXT,
    weight: DataTypes.NUMERIC,

    // Computed in application code on save (Sequelize has no GENERATED ALWAYS AS helper);
    // mirrors the DB-level generated column defined in Appendix A DDL.
    is_failed: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
    },

    numeric_value: DataTypes.NUMERIC,
    numeric_unit: DataTypes.TEXT,
    display_value: DataTypes.TEXT,
    details_type: DataTypes.TEXT,
    savings_ms: DataTypes.NUMERIC,
    savings_bytes: DataTypes.BIGINT,
    warnings: DataTypes.JSONB,
    error_message: DataTypes.TEXT,
    details: DataTypes.JSONB,
  },
  {
    tableName: "lighthouse_audit_items",
    timestamps: false,
    hooks: {
      beforeValidate: (item) => {
        item.is_failed = item.score !== null && item.score !== undefined && Number(item.score) < 0.9;
      },
    },
  }
);

module.exports = LighthouseAuditItem;
