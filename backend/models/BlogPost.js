// models/BlogPost.js
// Blog posts shown on the public website, managed from the admin portal.

const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const BlogPost = sequelize.define(
  "BlogPost",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    author_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },

    title: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    slug: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },

    excerpt: DataTypes.TEXT,

    // HTML or Markdown - the frontend decides how to render it.
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    cover_image_url: DataTypes.TEXT,
    category: DataTypes.STRING,

    tags: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      allowNull: false,
      defaultValue: [],
    },

    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "draft",
      validate: { isIn: [["draft", "published", "archived"]] },
    },

    is_featured: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    meta_title: DataTypes.TEXT,
    meta_description: DataTypes.TEXT,

    reading_time_min: {
      type: DataTypes.SMALLINT,
      defaultValue: 1,
    },

    view_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },

    published_at: DataTypes.DATE,

    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },

    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "blog_posts",
    timestamps: false,
    indexes: [
      { fields: ["status", "published_at"] },
      { fields: ["category"] },
    ],
    hooks: {
      beforeValidate: (post) => {
        const words = String(post.content || "").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
        post.reading_time_min = Math.max(1, Math.ceil(words / 200));
        post.updated_at = new Date();
      },
    },
  }
);

module.exports = BlogPost;
