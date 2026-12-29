const router = require("express").Router();
const { optionalAuth } = require("../middlewares/auth");
const { createInquiry } = require("../controllers/inquiry.controller");

router.post("/", optionalAuth, createInquiry);

module.exports = router;
