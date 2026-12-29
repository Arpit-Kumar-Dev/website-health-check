// middlewares/auth.js
const jwt = require("jsonwebtoken");
const { User } = require("../models");

function readBearer(req) {
  const header = req.headers.authorization;
  return header?.startsWith("Bearer ") ? header.slice(7) : null;
}

// Attaches req.user if a valid token is present; never blocks the request.
function optionalAuth(req, _res, next) {
  const token = readBearer(req);
  if (token) {
    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      // invalid token -> treat as guest
    }
  }
  next();
}

// Requires a valid login token.
function requireAuth(req, res, next) {
  const token = readBearer(req);
  if (!token) return res.status(401).json({ error: "Authentication required" });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

// Requires a valid login token AND an admin account. The role is re-checked
// in the database so a demoted/deleted admin loses access immediately.
async function requireAdmin(req, res, next) {
  const token = readBearer(req);
  if (!token) return res.status(401).json({ error: "Authentication required" });
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
  try {
    const user = await User.findByPk(payload.sub, { attributes: ["id", "email", "role", "deleted_at"] });
    if (!user || user.deleted_at || user.role !== "admin") {
      return res.status(403).json({ error: "Admin access required" });
    }
    req.user = { ...payload, role: user.role };
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { optionalAuth, requireAuth, requireAdmin };
