const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const BlogLabel = sequelize.define(
  "BlogLabel",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    kind: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { isIn: [["category", "tag"]] },
    },
    name: { type: DataTypes.STRING, allowNull: false },
    created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  {
    tableName: "blog_labels",
    timestamps: false,
    indexes: [{ unique: true, fields: ["kind", "name"] }],
  }
);

module.exports = BlogLabel;
