// services/lighthouse.service.js
// Runs a single Lighthouse pass for a device preset and writes everything to
// PostgreSQL: normalized metrics (lighthouse_runs), every check
// (lighthouse_audit_items) and the full raw LHR (lighthouse_runs.full_lhr).

const { v4: uuidv4 } = require("uuid");
const { LighthouseRun, LighthouseAuditItem } = require("../models");

function pickCategoryScore(lhr, category) {
  const c = lhr.categories && lhr.categories[category];
  return c && typeof c.score === "number" ? c.score : null;
}

function audit(lhr, id) {
  return lhr.audits && lhr.audits[id] ? lhr.audits[id] : null;
}

function buildAuditItemRows(lhr, runId) {
  const rows = [];
  for (const [category, catData] of Object.entries(lhr.categories || {})) {
    for (const ref of catData.auditRefs || []) {
      const a = lhr.audits[ref.id];
      if (!a) continue;
      const score = a.score;
      rows.push({
        run_id: runId,
        category,
        group_name: ref.group || null,
        lh_audit_id: ref.id,
        title: a.title || null,
        description: a.description || null,
        score,
        score_display_mode: a.scoreDisplayMode || null,
        weight: ref.weight ?? null,
        // bulkCreate skips model hooks — set this explicitly so /issues works
        is_failed: score !== null && score !== undefined && Number(score) < 0.9,
        numeric_value: a.numericValue ?? null,
        numeric_unit: a.numericUnit || null,
        display_value: a.displayValue || null,
        details_type: a.details?.type || null,
        savings_ms: a.details?.overallSavingsMs ?? null,
        savings_bytes: a.details?.overallSavingsBytes ?? null,
        warnings: a.warnings || null,
        error_message: a.errorMessage || null,
        details: a.details || null,
      });
    }
  }
  return rows;
}

async function runLighthouse(targetUrl, devicePreset) {
  // lighthouse and chrome-launcher are ESM-only, so they must be imported dynamically.
  const { default: lighthouse } = await import("lighthouse");
  const chromeLauncher = await import("chrome-launcher");

  let config; // undefined = Lighthouse default (mobile) config
  if (devicePreset === "desktop") {
    ({ default: config } = await import("lighthouse/core/config/desktop-config.js"));
  }

  const chrome = await chromeLauncher.launch({ chromeFlags: ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const runnerResult = await lighthouse(
      targetUrl,
      {
        logLevel: "error",
        output: "json",
        onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
        port: chrome.port,
      },
      config
    );
    return runnerResult.lhr;
  } finally {
    await chrome.kill();
  }
}

// Runs Lighthouse for one device preset and persists the normalized rows plus raw LHR. Returns the created LighthouseRun row.
async function collectLighthouseRun(audit_id, targetUrl, devicePreset, page_id = null) {
  const runId = uuidv4();
  const startedAt = Date.now();

  const lhr = await runLighthouse(targetUrl, devicePreset);

  const runRow = {
    id: runId,
    audit_id,
    page_id,
    device_preset: devicePreset,
    status: lhr.runtimeError ? "failed" : "done",
    lighthouse_version: lhr.lighthouseVersion,
    requested_url: lhr.requestedUrl,
    final_url: lhr.finalUrl,
    fetch_time: lhr.fetchTime ? new Date(lhr.fetchTime) : new Date(),
    gather_mode: lhr.gatherMode || null,
    form_factor: lhr.configSettings?.formFactor || devicePreset,
    locale: lhr.configSettings?.locale || null,
    user_agent: lhr.environment?.hostUserAgent || null,
    chrome_version: lhr.environment?.hostUserAgent || null,
    throttling_method: lhr.configSettings?.throttlingMethod || null,
    throttling: lhr.configSettings?.throttling || null,
    screen_emulation: lhr.configSettings?.screenEmulation || null,
    run_warnings: lhr.runWarnings || null,
    runtime_error: lhr.runtimeError || null,

    performance_score: pickCategoryScore(lhr, "performance"),
    accessibility_score: pickCategoryScore(lhr, "accessibility"),
    best_practices_score: pickCategoryScore(lhr, "best-practices"),
    seo_score: pickCategoryScore(lhr, "seo"),

    fcp_ms: audit(lhr, "first-contentful-paint")?.numericValue ?? null,
    fcp_score: audit(lhr, "first-contentful-paint")?.score ?? null,
    lcp_ms: audit(lhr, "largest-contentful-paint")?.numericValue ?? null,
    lcp_score: audit(lhr, "largest-contentful-paint")?.score ?? null,
    si_ms: audit(lhr, "speed-index")?.numericValue ?? null,
    si_score: audit(lhr, "speed-index")?.score ?? null,
    tbt_ms: audit(lhr, "total-blocking-time")?.numericValue ?? null,
    tbt_score: audit(lhr, "total-blocking-time")?.score ?? null,
    cls: audit(lhr, "cumulative-layout-shift")?.numericValue ?? null,
    cls_score: audit(lhr, "cumulative-layout-shift")?.score ?? null,
    tti_ms: audit(lhr, "interactive")?.numericValue ?? null,
    tti_score: audit(lhr, "interactive")?.score ?? null,
    ttfb_ms: audit(lhr, "server-response-time")?.numericValue ?? null,

    total_byte_weight: audit(lhr, "total-byte-weight")?.numericValue ?? null,
    total_requests: audit(lhr, "network-requests")?.details?.items?.length ?? null,
    dom_size: audit(lhr, "dom-size")?.numericValue ?? null,
    main_thread_work_ms: audit(lhr, "mainthread-work-breakdown")?.numericValue ?? null,
    bootup_time_ms: audit(lhr, "bootup-time")?.numericValue ?? null,

    uses_https: audit(lhr, "is-on-https")?.score === 1,
    has_viewport_meta: audit(lhr, "viewport")?.score === 1,
    is_crawlable: audit(lhr, "is-crawlable")?.score === 1,

    resource_summary: audit(lhr, "resource-summary")?.details || null,
    network_requests: audit(lhr, "network-requests")?.details || null,
    main_thread_tasks: audit(lhr, "mainthread-work-breakdown")?.details || null,
    stack_packs: lhr.stackPacks || null,
    entities: audit(lhr, "third-party-summary")?.details || null,

    final_screenshot_url: audit(lhr, "final-screenshot")?.details?.data || null,
    screenshot_thumbnails: audit(lhr, "screenshot-thumbnails")?.details?.items || null,

    full_lhr: lhr,
    duration_ms: Date.now() - startedAt,
    created_at: new Date(),
  };

  const createdRun = await LighthouseRun.create(runRow);

  const itemRows = buildAuditItemRows(lhr, runId);
  if (itemRows.length) {
    await LighthouseAuditItem.bulkCreate(itemRows);
  }

  return createdRun;
}

module.exports = { collectLighthouseRun };
