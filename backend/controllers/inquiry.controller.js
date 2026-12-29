const { Op } = require("sequelize");
const { ContactInquiry } = require("../models");
const { getPagination, pageMeta } = require("../utils/pagination");

const SERVICES = ["SEO", "Performance optimization", "Analytics"];

function cleanServices(input) {
  const list = Array.isArray(input) ? input : String(input || "").split(",");
  return [...new Set(list.map((s) => String(s).trim()).filter((s) => SERVICES.includes(s)))];
}

async function createInquiry(req, res) {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim();
  const phone = String(req.body.phone || "").trim();
  const website = String(req.body.website || "").trim();
  const message = String(req.body.message || "").trim();
  const services = cleanServices(req.body.services);

  if (!name || !email) return res.status(400).json({ error: "Name and email are required" });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email" });
  if (!services.length) return res.status(400).json({ error: "Pick at least one service" });

  const row = await ContactInquiry.create({
    user_id: req.user?.sub || null,
    name,
    email,
    phone: phone || null,
    website: website || null,
    services,
    message: message || null,
  });
  res.status(201).json({ id: row.id, ok: true });
}

async function adminList(req, res) {
  const { page, limit, offset } = getPagination(req.query, 10, 50);
  const where = {};
  if (req.query.status) where.status = req.query.status;
  if (req.query.search) {
    const s = `%${req.query.search}%`;
    where[Op.or] = [
      { name: { [Op.iLike]: s } },
      { email: { [Op.iLike]: s } },
      { website: { [Op.iLike]: s } },
      { phone: { [Op.iLike]: s } },
    ];
  }
  const { rows, count } = await ContactInquiry.findAndCountAll({
    where,
    order: [["created_at", "DESC"]],
    limit,
    offset,
  });
  res.json({ inquiries: rows, pagination: pageMeta(count, page, limit) });
}

async function adminUpdateStatus(req, res) {
  const row = await ContactInquiry.findByPk(req.params.id);
  if (!row) return res.status(404).json({ error: "Inquiry not found" });
  const status = req.body.status;
  if (!["new", "in_progress", "closed"].includes(status)) {
    return res.status(400).json({ error: "status must be new, in_progress, or closed" });
  }
  row.status = status;
  row.updated_at = new Date();
  await row.save();
  res.json(row);
}

module.exports = { createInquiry, adminList, adminUpdateStatus, SERVICES };
