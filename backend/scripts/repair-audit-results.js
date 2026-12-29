// One-time repair for audits that finished Lighthouse but were marked failed
// because SMTP threw, plus backfill of is_failed on audit items.
const { Client } = require("pg");
require("dotenv").config();

async function main() {
  const c = new Client({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME || "AuditPro",
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD,
  });
  await c.connect();

  const repaired = await c.query(`
    UPDATE audits
    SET status = 'complete',
        error_message = NULL,
        failed_stage = NULL,
        progress_percent = 100
    WHERE status = 'failed'
      AND error_message ILIKE '%Invalid login%'
      AND EXISTS (SELECT 1 FROM lighthouse_runs lr WHERE lr.audit_id = audits.id)
    RETURNING id, hostname
  `);
  console.log("Repaired audits:", repaired.rows);

  const items = await c.query(`
    UPDATE lighthouse_audit_items
    SET is_failed = (score IS NOT NULL AND score < 0.9)
    WHERE is_failed IS NULL
  `);
  console.log("Backfilled is_failed rows:", items.rowCount);

  await c.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
