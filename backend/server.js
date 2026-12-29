// server.js
require("dotenv").config();
const express = require("express");
require("express-async-errors"); // lets async route handlers throw into errorHandler
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const { sequelize } = require("./models");
const routes = require("./routes");
const { notFound, errorHandler } = require("./middlewares/errorHandler");

const app = express();
app.set("trust proxy", 1);

app.use(helmet());
app.use(cors());
app.use(morgan("dev"));
app.use(express.json({ limit: "2mb" })); // blog content can be long

app.get("/health", (_req, res) => res.json({ ok: true }));
app.get("/report/:token", (req, res) => {
  const front = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
  res.redirect(`${front}/report/${req.params.token}`);
});
app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

async function start() {
  // Case-insensitive email columns (CITEXT) need this extension.
  await sequelize.query("CREATE EXTENSION IF NOT EXISTS citext");
  await sequelize.sync({ alter: true });
  // Backward compatibility: the original schema enforced one mobile + one desktop run per audit.
  // Full-site audits need one pair per discovered page.
  await sequelize.query('DROP INDEX IF EXISTS "lighthouse_runs_audit_id_device_preset"');
  await sequelize.query('CREATE UNIQUE INDEX IF NOT EXISTS "lighthouse_runs_audit_page_device_unique" ON "lighthouse_runs" ("audit_id", "page_id", "device_preset")');
  console.log("PostgreSQL connected, models synchronized");

  const { ensureDefaultPlans } = require("./services/subscription.service");
  await ensureDefaultPlans();

  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`Server running on port ${port}`));
}

start().catch((error) => {
  console.error("Startup failed:", error);
  process.exit(1);
});
