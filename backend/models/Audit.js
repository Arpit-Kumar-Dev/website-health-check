// models/Audit.js
// Central request + lifecycle record. GA4 columns intentionally removed:
// no google_connection_id, ga4_property_id, ga4_property_name, ga4_status.

const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Audit = sequelize.define(
  "Audit",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },

    requester_name: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    requester_email: {
      type: DataTypes.CITEXT,
      allowNull: false,
    },

    target_url: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    normalized_url: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    hostname: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    final_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    site_title: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    favicon_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    // Lighthouse only. GA4 flag removed from scope.
    scope: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {
        lighthouse: true,
      },
    },

    status: {
      type: DataTypes.STRING,
      defaultValue: "queued",
      allowNull: false,
      validate: {
        isIn: [[
          "queued",
          "collecting",
          "processing",
          "validating",
          "complete",
          "failed",
        ]],
      },
    },

    progress_percent: {
      type: DataTypes.SMALLINT,
      defaultValue: 0,
      validate: { min: 0, max: 100 },
    },

    failed_stage: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    error_message: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    lighthouse_status: {
      type: DataTypes.STRING,
      defaultValue: "pending",
      validate: {
        isIn: [["pending", "running", "done", "failed", "skipped"]],
      },
    },

    report_token: {
      type: DataTypes.TEXT,
      allowNull: false,
      unique: true,
    },

    report_token_expires_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    report_pdf_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    consent_accepted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },

    queue_job_id: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    attempt_count: {
      type: DataTypes.SMALLINT,
      defaultValue: 0,
    },

    ip_address: {
      type: DataTypes.INET,
      allowNull: true,
    },

    user_agent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    referrer: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    utm_source: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    utm_medium: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    utm_campaign: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },

    started_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    completed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    emailed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    claimed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    retention_until: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "audits",
    timestamps: false,
  }
);

module.exports = Audit;
