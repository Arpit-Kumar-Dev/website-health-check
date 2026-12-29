// models/EmailDelivery.js
// Report, registration-reminder and failure email delivery records.

const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const EmailDelivery = sequelize.define(
  "EmailDelivery",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    audit_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    to_email: {
      type: DataTypes.CITEXT,
      allowNull: false,
    },

    template: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        isIn: [["audit_report", "register_reminder", "audit_failed"]],
      },
    },

    subject: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    attachments: {
      type: DataTypes.JSONB,
      allowNull: true,
    },

    cta_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    provider: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    provider_message_id: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    status: {
      type: DataTypes.TEXT,
      defaultValue: "queued",
      allowNull: false,
      validate: {
        isIn: [["queued", "sent", "delivered", "bounced", "complained", "failed"]],
      },
    },

    error: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    sent_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    opened_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    clicked_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "email_deliveries",
    timestamps: false,
  }
);

module.exports = EmailDelivery;
