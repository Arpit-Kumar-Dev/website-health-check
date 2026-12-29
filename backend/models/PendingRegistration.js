// models/PendingRegistration.js
// Temporary signup challenges. Account is created only after OTP verification.

const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const PendingRegistration = sequelize.define(
  "PendingRegistration",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    email: {
      type: DataTypes.CITEXT,
      allowNull: false,
    },
    username: DataTypes.TEXT,
    password_hash: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    otp_hash: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    attempts: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    marketing_opt_in: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    terms_accepted_at: DataTypes.DATE,
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "pending_registrations",
    timestamps: false,
    indexes: [{ fields: ["email"] }, { fields: ["expires_at"] }],
  }
);

module.exports = PendingRegistration;
