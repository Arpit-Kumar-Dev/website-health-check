// models/LighthouseRun.js
// One normalized row per mobile/desktop Lighthouse run.
// The full raw LHR is kept in the full_lhr JSONB column.

const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const LighthouseRun = sequelize.define(
  "LighthouseRun",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    audit_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    page_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },

    device_preset: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: { isIn: [["mobile", "desktop"]] },
    },

    status: {
      type: DataTypes.TEXT,
      defaultValue: "done",
      allowNull: false,
      validate: { isIn: [["running", "done", "failed"]] },
    },

    lighthouse_version: DataTypes.TEXT,
    requested_url: DataTypes.TEXT,
    final_url: DataTypes.TEXT,
    fetch_time: DataTypes.DATE,
    gather_mode: DataTypes.TEXT,
    form_factor: DataTypes.TEXT,
    locale: DataTypes.TEXT,
    user_agent: DataTypes.TEXT,
    chrome_version: DataTypes.TEXT,
    benchmark_index: DataTypes.NUMERIC,
    throttling_method: DataTypes.TEXT,
    throttling: DataTypes.JSONB,
    screen_emulation: DataTypes.JSONB,
    run_warnings: DataTypes.JSONB,
    runtime_error: DataTypes.JSONB,

    performance_score: { type: DataTypes.DECIMAL(4, 3), validate: { min: 0, max: 1 } },
    accessibility_score: { type: DataTypes.DECIMAL(4, 3), validate: { min: 0, max: 1 } },
    best_practices_score: { type: DataTypes.DECIMAL(4, 3), validate: { min: 0, max: 1 } },
    seo_score: { type: DataTypes.DECIMAL(4, 3), validate: { min: 0, max: 1 } },

    fcp_ms: DataTypes.NUMERIC,
    fcp_score: DataTypes.DECIMAL(4, 3),
    lcp_ms: DataTypes.NUMERIC,
    lcp_score: DataTypes.DECIMAL(4, 3),
    si_ms: DataTypes.NUMERIC,
    si_score: DataTypes.DECIMAL(4, 3),
    tbt_ms: DataTypes.NUMERIC,
    tbt_score: DataTypes.DECIMAL(4, 3),
    cls: DataTypes.NUMERIC,
    cls_score: DataTypes.DECIMAL(4, 3),
    tti_ms: DataTypes.NUMERIC,
    tti_score: DataTypes.DECIMAL(4, 3),
    ttfb_ms: DataTypes.NUMERIC,
    inp_ms: DataTypes.NUMERIC,
    max_potential_fid_ms: DataTypes.NUMERIC,

    lcp_breakdown: DataTypes.JSONB,
    lcp_element: DataTypes.TEXT,
    lcp_element_snippet: DataTypes.TEXT,
    cls_elements: DataTypes.JSONB,

    total_byte_weight: DataTypes.BIGINT,
    total_requests: DataTypes.INTEGER,
    dom_size: DataTypes.INTEGER,
    dom_max_depth: DataTypes.INTEGER,
    dom_max_children: DataTypes.INTEGER,
    main_thread_work_ms: DataTypes.NUMERIC,
    bootup_time_ms: DataTypes.NUMERIC,
    long_tasks_count: DataTypes.INTEGER,
    total_task_time_ms: DataTypes.NUMERIC,
    max_rtt_ms: DataTypes.NUMERIC,
    max_server_latency_ms: DataTypes.NUMERIC,
    throughput_kbps: DataTypes.NUMERIC,

    num_scripts: DataTypes.INTEGER,
    num_stylesheets: DataTypes.INTEGER,
    num_fonts: DataTypes.INTEGER,
    script_bytes: DataTypes.BIGINT,
    stylesheet_bytes: DataTypes.BIGINT,
    image_bytes: DataTypes.BIGINT,
    font_bytes: DataTypes.BIGINT,
    document_bytes: DataTypes.BIGINT,
    media_bytes: DataTypes.BIGINT,
    other_bytes: DataTypes.BIGINT,
    third_party_bytes: DataTypes.BIGINT,
    third_party_blocking_ms: DataTypes.NUMERIC,
    render_blocking_savings_ms: DataTypes.NUMERIC,
    unused_js_bytes: DataTypes.BIGINT,
    unused_css_bytes: DataTypes.BIGINT,
    image_savings_bytes: DataTypes.BIGINT,
    text_compression_savings_bytes: DataTypes.BIGINT,

    uses_https: DataTypes.BOOLEAN,
    has_viewport_meta: DataTypes.BOOLEAN,
    is_crawlable: DataTypes.BOOLEAN,

    failed_audits_count: DataTypes.INTEGER,
    passed_audits_count: DataTypes.INTEGER,
    manual_audits_count: DataTypes.INTEGER,

    resource_summary: DataTypes.JSONB,
    network_requests: DataTypes.JSONB,
    main_thread_tasks: DataTypes.JSONB,
    timing_summary: DataTypes.JSONB,
    stack_packs: DataTypes.JSONB,
    entities: DataTypes.JSONB,
    js_libraries: DataTypes.JSONB,
    field_data: DataTypes.JSONB,

    final_screenshot_url: DataTypes.TEXT,
    screenshot_thumbnails: DataTypes.JSONB,
    treemap_url: DataTypes.TEXT,
    raw_report_url: DataTypes.TEXT,

    // Full raw Lighthouse report (LHR). PostgreSQL is the only database, so it lives here.
    full_lhr: DataTypes.JSONB,

    duration_ms: DataTypes.INTEGER,

    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "lighthouse_runs",
    timestamps: false,
    indexes: [{ unique: true, fields: ["audit_id", "page_id", "device_preset"], name: "lighthouse_runs_audit_page_device_unique" }],
  }
);

module.exports = LighthouseRun;
