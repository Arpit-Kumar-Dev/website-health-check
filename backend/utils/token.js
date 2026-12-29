// utils/token.js
const crypto = require("crypto");

function generateReportToken() {
  return crypto.randomBytes(32).toString("hex");
}

module.exports = { generateReportToken };
