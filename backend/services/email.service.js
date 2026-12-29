// services/email.service.js
const nodemailer = require("nodemailer");
const { EmailDelivery, LighthouseRun } = require("../models");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  connectionTimeout: 8000,
  greetingTimeout: 8000,
  socketTimeout: 12000,
  auth: process.env.SMTP_USER
    ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
    : undefined,
});

function frontUrl() {
  return (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
}

function asPercent(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  const n = Number(value);
  return n <= 1 ? Math.round(n * 100) : Math.round(n);
}

async function attachDeviceScores(audit) {
  const runs = await LighthouseRun.findAll({
    where: { audit_id: audit.id },
    attributes: ["device_preset", "performance_score", "status"],
  });
  const avg = (preset) => {
    const rows = runs.filter((r) => r.device_preset === preset && r.performance_score != null && r.status !== "failed");
    if (!rows.length) return null;
    const mean = rows.reduce((sum, r) => sum + Number(r.performance_score), 0) / rows.length;
    return { performance: asPercent(mean) };
  };
  audit._mobileScores = avg("mobile");
  audit._desktopScores = avg("desktop");
}

// ---------------------------------------------------------------- email design
// Table-based layout with inline styles + bgcolor attributes so it renders
// consistently in Gmail, Outlook and Apple Mail (including dark mode).
const C = {
  page: "#060d11",
  card: "#0b151b",
  panel: "#112028",
  border: "#1f3340",
  text: "#f4f7f8",
  muted: "#aebbc0",
  faint: "#7d8d94",
  brand: "#ff2d4b",
  good: "#0cce6b",
  warn: "#ffa400",
  bad: "#ff4e42",
};
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function scoreMeta(score) {
  if (score === null || score === undefined) return { color: C.faint, label: "Not available" };
  if (score >= 90) return { color: C.good, label: "Good" };
  if (score >= 50) return { color: C.warn, label: "Needs improvement" };
  return { color: C.bad, label: "Poor" };
}

function button(href, label, { primary = true } = {}) {
  const bg = primary ? C.brand : "transparent";
  const border = primary ? C.brand : C.border;
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0">
      <tr>
        <td align="center" bgcolor="${bg}" style="border-radius:10px;border:1px solid ${border}">
          <a href="${esc(href)}" target="_blank"
             style="display:inline-block;padding:13px 26px;font-family:${FONT};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px">
            ${esc(label)}
          </a>
        </td>
      </tr>
    </table>`;
}

function layout({ preheader, heading, body, toEmail }) {
  // The unique footer stops Gmail from collapsing the tail of repeated
  // emails behind a "..." (it trims text that matches earlier messages).
  const stamp = new Date().toUTCString().replace(" GMT", " UTC");
  const uid = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark light">
  <meta name="supported-color-schemes" content="dark light">
  <title>${esc(heading)}</title>
</head>
<body style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px">
    ${esc(preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background:${C.page}">
    <tr>
      <td align="center" style="padding:32px 12px">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px">
          <tr>
            <td style="padding:0 4px 18px;font-family:${FONT};font-size:22px;font-weight:800;letter-spacing:-0.3px;color:${C.brand}">
              Website Health Check
            </td>
          </tr>
          <tr>
            <td bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.border};border-radius:16px;padding:36px 32px;font-family:${FONT};color:${C.text}">
              <h1 style="margin:0 0 16px;font-family:${FONT};font-size:26px;line-height:1.25;font-weight:800;color:${C.text}">${esc(heading)}</h1>
              ${body}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:22px 12px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:${C.faint}">
              Sent to ${esc(toEmail)} &middot; ${esc(stamp)}<br>
              &copy; ${new Date().getFullYear()} Website Health Check. Website audits powered by Lighthouse.
              <span style="display:none;font-size:1px;color:${C.page}">&nbsp;ref ${uid}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function scoreCard(label, icon, score) {
  const { color, label: verdict } = scoreMeta(score);
  const shown = score ?? "&ndash;";
  return `
    <td width="50%" valign="top" style="padding:0 6px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td align="center" bgcolor="${C.panel}" style="background:${C.panel};border:1px solid ${C.border};border-radius:14px;padding:20px 10px">
            <div style="font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${C.muted};margin-bottom:14px">${icon} ${label}</div>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center">
              <tr>
                <td align="center" width="84" height="84" style="width:84px;height:84px;border:5px solid ${color};border-radius:50%;font-family:${FONT};font-size:30px;font-weight:800;color:${color}">
                  ${shown}
                </td>
              </tr>
            </table>
            <div style="font-family:${FONT};font-size:13px;font-weight:600;color:${color};margin-top:12px">${verdict}</div>
          </td>
        </tr>
      </table>
    </td>`;
}

function renderAuditReportEmail(audit) {
  const mobile = audit._mobileScores?.performance ?? null;
  const desktop = audit._desktopScores?.performance ?? null;
  const reportUrl = `${frontUrl()}/report/${audit.report_token}`;
  const registerUrl = `${frontUrl()}/register?report_token=${audit.report_token}`;
  const name = esc(audit.requester_name || "there");

  const body = `
    <p style="margin:0 0 6px;font-family:${FONT};font-size:16px;line-height:1.6;color:${C.muted}">Hi ${name},</p>
    <p style="margin:0 0 26px;font-family:${FONT};font-size:16px;line-height:1.6;color:${C.muted}">
      We've finished auditing
      <a href="${esc(audit.target_url)}" style="color:#ffffff;font-weight:700;text-decoration:underline">${esc(audit.hostname || audit.target_url)}</a>.
      Here's how it performs:
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 -6px 8px">
      <tr>
        ${scoreCard("Mobile", "&#128241;", mobile)}
        ${scoreCard("Desktop", "&#128187;", desktop)}
      </tr>
    </table>
    <p style="margin:6px 0 28px;font-family:${FONT};font-size:12px;color:${C.faint};text-align:center">
      Performance score out of 100 &middot; <span style="color:${C.good}">90+ good</span> &middot; <span style="color:${C.warn}">50&ndash;89 needs work</span> &middot; <span style="color:${C.bad}">below 50 poor</span>
    </p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 30px">
      <tr><td>${button(reportUrl, "View your full report")}</td></tr>
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td bgcolor="${C.panel}" style="background:${C.panel};border:1px solid ${C.border};border-left:4px solid ${C.brand};border-radius:12px;padding:20px 22px">
          <div style="font-family:${FONT};font-size:16px;font-weight:700;color:${C.text};margin-bottom:6px">Want the full picture?</div>
          <div style="font-family:${FONT};font-size:14px;line-height:1.6;color:${C.muted};margin-bottom:16px">
            Create a free account to unlock the detailed dashboard: SEO, accessibility, best practices, page-by-page insights and audit history.
          </div>
          ${button(registerUrl, "Create free account", { primary: false })}
        </td>
      </tr>
    </table>`;

  const text = [
    `Hi ${audit.requester_name || "there"},`,
    ``,
    `Your Lighthouse audit for ${audit.target_url} is complete.`,
    `Mobile performance: ${mobile ?? "n/a"}`,
    `Desktop performance: ${desktop ?? "n/a"}`,
    ``,
    `View your full report: ${reportUrl}`,
    `Create a free account for the detailed dashboard: ${registerUrl}`,
  ].join("\n");

  return {
    subject: `Your website audit for ${audit.hostname} is ready`,
    html: layout({
      preheader: `Mobile ${mobile ?? "n/a"} · Desktop ${desktop ?? "n/a"} — your audit for ${audit.hostname} is complete.`,
      heading: "Your audit is ready",
      body,
      toEmail: audit.requester_email,
    }),
    text,
    reportUrl,
  };
}

function renderFailedEmail(audit) {
  const retryUrl = `${frontUrl()}/new-audit`;
  const body = `
    <p style="margin:0 0 6px;font-family:${FONT};font-size:16px;line-height:1.6;color:${C.muted}">Hi ${esc(audit.requester_name || "there")},</p>
    <p style="margin:0 0 20px;font-family:${FONT};font-size:16px;line-height:1.6;color:${C.muted}">
      We couldn't finish auditing <strong style="color:#ffffff">${esc(audit.hostname || audit.target_url)}</strong>.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 26px">
      <tr>
        <td bgcolor="${C.panel}" style="background:${C.panel};border:1px solid ${C.border};border-left:4px solid ${C.bad};border-radius:12px;padding:16px 20px;font-family:${FONT};font-size:14px;line-height:1.6;color:${C.muted}">
          <strong style="color:${C.text}">What happened</strong><br>
          ${esc(audit.error_message || "An unknown error occurred while running the audit.")}
        </td>
      </tr>
    </table>
    <p style="margin:0 0 22px;font-family:${FONT};font-size:15px;line-height:1.6;color:${C.muted}">
      This is usually temporary &mdash; the site may have been unreachable or blocked automated tools. Please try again.
    </p>
    ${button(retryUrl, "Try again")}`;

  return {
    subject: `We couldn't finish auditing ${audit.hostname}`,
    html: layout({
      preheader: `Something went wrong while auditing ${audit.hostname}. You can try again.`,
      heading: "Your audit didn't finish",
      body,
      toEmail: audit.requester_email,
    }),
    text: `Hi ${audit.requester_name || "there"},\n\nWe couldn't finish auditing ${audit.target_url}: ${audit.error_message || "unknown error"}.\nPlease try again: ${retryUrl}`,
  };
}

function renderOtpEmail(toEmail, otp, username, purpose = "account") {
  const guest = purpose === "guest";
  const subject = guest ? "Verify your email for this Website Health Check report" : "Your Website Health Check verification code";
  const intro = guest
    ? "Use this code to confirm your email. We'll send your website audit there. This does not create an account."
    : "Use this one-time code to finish creating your account.";

  const body = `
    <p style="margin:0 0 6px;font-family:${FONT};font-size:16px;line-height:1.6;color:${C.muted}">Hi ${esc(username || "there")},</p>
    <p style="margin:0 0 24px;font-family:${FONT};font-size:16px;line-height:1.6;color:${C.muted}">${esc(intro)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px">
      <tr>
        <td align="center" bgcolor="${C.panel}" style="background:${C.panel};border:1px dashed ${C.brand};border-radius:14px;padding:24px 10px">
          <div style="font-family:${FONT};font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:${C.faint};margin-bottom:10px">Verification code</div>
          <div style="font-family:'SFMono-Regular',Consolas,'Courier New',monospace;font-size:38px;line-height:1;font-weight:800;letter-spacing:10px;color:#ffffff;padding-left:10px">${esc(otp)}</div>
        </td>
      </tr>
    </table>
    <p style="margin:0;font-family:${FONT};font-size:13px;line-height:1.6;color:${C.faint}">
      &#9201; This code expires in 10 minutes. If you didn't request it, you can safely ignore this email.
    </p>`;

  return {
    subject,
    html: layout({
      preheader: `Your Website Health Check verification code is ${otp}`,
      heading: guest ? "Confirm your email" : "Verify your email",
      body,
      toEmail,
    }),
    text: `Hi ${username || "there"},\n\n${intro}\n\nVerification code: ${otp}\n\nThis code expires in 10 minutes. If you didn't request it, ignore this email.`,
  };
}

async function sendAuditEmail(audit, template) {
  if (template !== "audit_failed") await attachDeviceScores(audit);
  const rendered = template === "audit_failed" ? renderFailedEmail(audit) : renderAuditReportEmail(audit);
  const { subject, html, text } = rendered;

  const delivery = await EmailDelivery.create({
    audit_id: audit.id,
    to_email: audit.requester_email,
    template,
    subject,
    cta_url: rendered.reportUrl || `${frontUrl()}/register?report_token=${audit.report_token}`,
    provider: "smtp",
    status: "queued",
  });

  try {
    const info = await transporter.sendMail({
      from: process.env.MAIL_FROM,
      to: audit.requester_email,
      subject,
      html,
      text,
    });
    delivery.status = "sent";
    delivery.provider_message_id = info.messageId;
    delivery.sent_at = new Date();
    await delivery.save();
  } catch (err) {
    delivery.status = "failed";
    delivery.error = err.message;
    await delivery.save();
    throw err;
  }

  return delivery;
}

async function sendOtpEmail(toEmail, otp, username, purpose = "account") {
  const { subject, html, text } = renderOtpEmail(toEmail, otp, username, purpose);
  return transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: toEmail,
    subject,
    html,
    text,
  });
}

module.exports = { sendAuditEmail, sendOtpEmail, renderAuditReportEmail, renderFailedEmail, renderOtpEmail };