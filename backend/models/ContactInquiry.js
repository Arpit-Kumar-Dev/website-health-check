const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ContactInquiry = sequelize.define(
  "ContactInquiry",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    user_id: { type: DataTypes.UUID, allowNull: true },
    name: { type: DataTypes.STRING, allowNull: false },
    email: { type: DataTypes.STRING, allowNull: false },
    phone: { type: DataTypes.STRING, allowNull: true },
    website: { type: DataTypes.STRING, allowNull: true },
    services: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    message: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "new",
      validate: { isIn: [["new", "in_progress", "closed"]] },
    },
    created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { tableName: "contact_inquiries", timestamps: false }
);

module.exports = ContactInquiry;
