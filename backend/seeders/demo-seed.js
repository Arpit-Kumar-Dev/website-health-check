// seeders/demo-seed.js
// Run with: node seeders/demo-seed.js
// Creates one registered user and one already-claimed audit row so the
// dashboard endpoints have something to return. Does not run Lighthouse.
require("dotenv").config();
const { sequelize, User, Audit, LighthouseRun } = require("../models");
const { generateReportToken } = require("../utils/token");

async function run() {
  await sequelize.query("CREATE EXTENSION IF NOT EXISTS citext");
  await sequelize.sync({ alter: true });

  const user = await User.create({
    email: "demo@example.com",
    username: "demo",
    password_hash: null,
    auth_provider: "password",
    email_verified_at: new Date(),
    terms_accepted_at: new Date(),
  });

  const auditRow = await Audit.create({
    user_id: user.id,
    requester_name: "Demo User",
    requester_email: user.email,
    target_url: "https://example.com",
    normalized_url: "https://example.com/",
    hostname: "example.com",
    scope: { lighthouse: true },
    status: "complete",
    progress_percent: 100,
    lighthouse_status: "done",
    report_token: generateReportToken(),
    consent_accepted: true,
    completed_at: new Date(),
    claimed_at: new Date(),
  });

  await LighthouseRun.create({
    audit_id: auditRow.id,
    device_preset: "mobile",
    status: "done",
    performance_score: 0.82,
    accessibility_score: 0.95,
    best_practices_score: 0.91,
    seo_score: 0.89,
  });

  console.log("Seeded user:", user.id, "audit:", auditRow.id);
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
