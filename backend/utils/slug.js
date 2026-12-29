// utils/slug.js
function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

// Returns a slug that is unique in `Model` (appends -2, -3 ... if needed).
async function uniqueSlug(Model, base, excludeId = null) {
  const { Op } = require("sequelize");
  const root = slugify(base) || "post";
  let candidate = root;
  let n = 1;
  for (;;) {
    const where = { slug: candidate };
    if (excludeId) where.id = { [Op.ne]: excludeId };
    const exists = await Model.findOne({ where, attributes: ["id"] });
    if (!exists) return candidate;
    n += 1;
    candidate = `${root}-${n}`;
  }
}

module.exports = { slugify, uniqueSlug };
