const express = require("express");
const router = express.Router();

const { previewUrl } = require("../controllers/urlController");
const { reportUrl } = require("../controllers/reportController");

router.get("/:shortCode", previewUrl);
router.post("/:shortCode/report", reportUrl);

module.exports = router;