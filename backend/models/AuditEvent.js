// models/AuditEvent.js
// Append-only log of lifecycle/module events for progress and debugging.

const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const AuditEvent = sequelize.define(
  "AuditEvent",
  {
    id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },

    audit_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    from_status: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    to_status: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    stage: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    message: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    meta: {
      type: DataTypes.JSONB,
      allowNull: true,
    },

    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "audit_events",
    timestamps: false,
  }
);

module.exports = AuditEvent;
