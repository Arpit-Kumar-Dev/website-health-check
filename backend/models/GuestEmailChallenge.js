const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const GuestEmailChallenge = sequelize.define(
  "GuestEmailChallenge",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    email: { type: DataTypes.CITEXT, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: true },
    otp_hash: { type: DataTypes.STRING, allowNull: false },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    verified_at: { type: DataTypes.DATE, allowNull: true },
    created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { tableName: "guest_email_challenges", timestamps: false }
);

module.exports = GuestEmailChallenge;
