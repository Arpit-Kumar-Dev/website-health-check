// seeders/admin-seed.js  ->  npm run seed:admin
// Creates (or promotes) the first admin account from ADMIN_EMAIL / ADMIN_PASSWORD
// and a sample published blog post. Safe to run more than once.
require("dotenv").config();
const { sequelize, User, BlogPost } = require("../models");
const { hashPassword } = require("../utils/password");
const { uniqueSlug } = require("../utils/slug");

async function run() {
  await sequelize.query("CREATE EXTENSION IF NOT EXISTS citext");
  await sequelize.sync({ alter: true });

  const email = process.env.ADMIN_EMAIL || "admin@example.com";
  const password = process.env.ADMIN_PASSWORD || "ChangeMe123!";

  let admin = await User.findOne({ where: { email } });
  if (admin) {
    admin.role = "admin";
    admin.email_verified_at = admin.email_verified_at || new Date();
    admin.deleted_at = null;
    await admin.save();
    console.log("Existing user promoted to admin:", email);
  } else {
    admin = await User.create({
      email,
      username: process.env.ADMIN_NAME || "Admin",
      password_hash: hashPassword(password),
      auth_provider: "password",
      role: "admin",
      email_verified_at: new Date(),
      terms_accepted_at: new Date(),
    });
    console.log("Admin created:", email);
  }

  if ((await BlogPost.count()) === 0) {
    await BlogPost.create({
      author_id: admin.id,
      title: "Welcome to our blog",
      slug: await uniqueSlug(BlogPost, "Welcome to our blog"),
      excerpt: "Tips on making your website faster, more accessible and easier to find.",
      content: "<p>This is a sample post. Edit or delete it from the admin portal.</p>",
      category: "General",
      tags: ["welcome", "performance"],
      status: "published",
      published_at: new Date(),
    });
    console.log("Sample blog post created");
  }

  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
