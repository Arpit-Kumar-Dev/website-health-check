// services/claim.service.js
// Section 11 of the schema doc: claim all unclaimed guest audits matching
// the verified email, in a transaction; plus the report-token fallback.

const { sequelize, Audit, User } = require("../models");
const { Op } = require("sequelize");

async function claimAuditsByVerifiedEmail(userId, verifiedEmail) {
  return sequelize.transaction(async (t) => {
    const [count] = await Audit.update(
      { user_id: userId, claimed_at: new Date(), retention_until: null },
      {
        where: {
          user_id: null,
          requester_email: verifiedEmail, // CITEXT column: case-insensitive match
        },
        transaction: t,
      }
    );
    return count;
  });
}

// One-audit proof-of-inbox fallback via the emailed report_token.
// Requires the caller to already be authenticated as `userId`.
async function claimAuditByReportToken(userId, reportToken) {
  const auditRow = await Audit.findOne({ where: { report_token: reportToken, user_id: null } });
  if (!auditRow) {
    throw new Error("No unclaimed audit found for this report token");
  }
  auditRow.user_id = userId;
  auditRow.claimed_at = new Date();
  auditRow.retention_until = null;
  await auditRow.save();
  return auditRow;
}

module.exports = { claimAuditsByVerifiedEmail, claimAuditByReportToken };
