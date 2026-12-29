// services/audit.service.js
// Full-site audit lifecycle. Discovers same-origin pages first, then runs
// Lighthouse on every crawlable page for the selected device presets.

const { Audit, AuditEvent, AuditPage, LighthouseRun } = require("../models");
const { collectLighthouseRun } = require("./lighthouse.service");
const { sendAuditEmail } = require("./email.service");
const { crawlWebsite } = require("./crawler.service");

async function logEvent(audit_id, from_status, to_status, stage, message, meta = null) {
  await AuditEvent.create({ audit_id, from_status, to_status, stage, message, meta });
}

async function setStatus(auditRow, to_status, extra = {}) {
  const from_status = auditRow.status;
  Object.assign(auditRow, { status: to_status, ...extra });
  await auditRow.save();
  await logEvent(auditRow.id, from_status, to_status, to_status, null, extra);
}

function getDevicePresets(scope = {}) {
  switch (scope.device_type) {
    case "mobile": return ["mobile"];
    case "desktop": return ["desktop"];
    default: return ["mobile", "desktop"];
  }
}

function toScorecard(run) {
  if (!run) return null;
  const n = (v) => (v === null || v === undefined ? null : Number(v));
  return {
    performance: n(run.performance_score),
    accessibility: n(run.accessibility_score),
    bestPractices: n(run.best_practices_score),
    seo: n(run.seo_score),
  };
}

async function processAudit(auditId) {
  const auditRow = await Audit.findByPk(auditId);
  if (!auditRow) throw new Error("Audit not found");

  let stage = "collecting";
  try {
    const scope = auditRow.scope || {};
    const devices = getDevicePresets(scope);

    await setStatus(auditRow, "collecting", {
      started_at: new Date(),
      lighthouse_status: "running",
      progress_percent: 5,
      failed_stage: null,
      error_message: null,
    });

    let pages;
    if (scope.crawl_pages === false) {
      pages = [await AuditPage.create({
        audit_id: auditRow.id,
        url: auditRow.normalized_url,
        normalized_url: auditRow.normalized_url,
        path: new URL(auditRow.normalized_url).pathname || "/",
        title: auditRow.site_title || null,
        depth: 0,
        order_index: 0,
        crawl_status: "crawled",
        crawled_at: new Date(),
      })];
    } else {
      pages = await crawlWebsite(auditRow, scope.max_pages);
    }

    if (!pages.length) throw new Error("No pages could be discovered from the supplied URL");
    auditRow.progress_percent = 30;
    await auditRow.save();

    const runnablePages = pages.filter((p) => p.crawl_status !== "skipped");
    const totalRuns = Math.max(1, runnablePages.length * devices.length);
    let completedRuns = 0;
    let firstFinalUrl = null;

    for (const page of runnablePages) {
      stage = "collecting";
      for (const device of devices) {
        const run = await collectLighthouseRun(auditRow.id, page.normalized_url, device, page.id);
        if (!firstFinalUrl && run.final_url) firstFinalUrl = run.final_url;
        completedRuns += 1;
        auditRow.progress_percent = Math.min(92, 30 + Math.round((completedRuns / totalRuns) * 62));
        await auditRow.save();
      }
    }

    auditRow.lighthouse_status = "done";
    auditRow.final_url = firstFinalUrl || auditRow.final_url;
    auditRow.progress_percent = 94;
    await auditRow.save();

    stage = "processing";
    await setStatus(auditRow, "processing", { progress_percent: 96 });

    stage = "validating";
    await setStatus(auditRow, "validating", { progress_percent: 98 });

    const successfulRunCount = await LighthouseRun.count({ where: { audit_id: auditRow.id } });
    if (!successfulRunCount) throw new Error("No Lighthouse runs were completed for the discovered pages");

    stage = "complete";
    await setStatus(auditRow, "complete", { progress_percent: 100, completed_at: new Date() });

    // Email is best-effort. Never mark a successful Lighthouse audit as failed
    // because SMTP credentials / delivery failed.
    try {
      await sendAuditEmail(auditRow, "audit_report");
      auditRow.emailed_at = new Date();
      await auditRow.save();
    } catch (emailErr) {
      console.error(`Audit ${auditRow.id} email failed:`, emailErr.message);
      await logEvent(auditRow.id, "complete", "complete", "email", emailErr.message);
    }
    return auditRow;
  } catch (err) {
    const fromStatus = auditRow.status;
    auditRow.status = "failed";
    auditRow.failed_stage = stage;
    auditRow.error_message = err.message;
    auditRow.lighthouse_status = stage === "collecting" ? "failed" : auditRow.lighthouse_status;
    auditRow.attempt_count = (auditRow.attempt_count || 0) + 1;
    await auditRow.save();
    await logEvent(auditRow.id, fromStatus, "failed", stage, err.message);

    try {
      await sendAuditEmail(auditRow, "audit_failed");
    } catch {
      // secondary email failure is already recorded in email_deliveries
    }
    throw err;
  }
}

module.exports = { processAudit, getDevicePresets, toScorecard };
