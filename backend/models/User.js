// models/User.js

const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const User = sequelize.define(
  "User",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    email: {
      type: DataTypes.CITEXT,
      allowNull: false,
      unique: true,
    },

    username: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    password_hash: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    auth_provider: {
      type: DataTypes.STRING,
      defaultValue: "password",
      allowNull: false,
      validate: {
        isIn: [["password", "google", "magic_link"]],
      },
    },

    // 'user' = normal registered account, 'admin' = can use /api/admin/*
    role: {
      type: DataTypes.STRING,
      defaultValue: "user",
      allowNull: false,
      validate: {
        isIn: [["user", "admin"]],
      },
    },

    email_verified_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    subscription_plan_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },

    subscription_started_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    marketing_opt_in: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },

    terms_accepted_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    last_login_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    // Posts published after this timestamp count as unread blog notifications.
    blogs_seen_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    registered_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },

    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },

    deleted_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "users",
    timestamps: false,
  }
);

module.exports = User;
