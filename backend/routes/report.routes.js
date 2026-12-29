const router = require("express").Router();
const { getPublicReport } = require("../controllers/audit.controller");

router.get("/:token", getPublicReport);

module.exports = router;
