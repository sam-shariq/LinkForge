const express = require("express");
const router = express.Router();

const {
  createUrl,
  getAllUrls,
  updateUrl,
  deleteUrl,
  getUrlAnalytics,
  generateUrlQrCode,
  getPublicUrls,
} = require("../controllers/urlController");

const { protect } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/validationMiddleware");
const { createUrlLimiter } = require("../middleware/rateLimitMiddleware");

const {
  createUrlValidation,
  updateUrlValidation,
} = require("../validators/urlValidators");

router.post(
  "/",
  protect,
  createUrlLimiter,
  createUrlValidation,
  validateRequest,
  createUrl,
);
router.get("/", protect, getAllUrls);
router.put("/:id", protect, updateUrlValidation, validateRequest, updateUrl);
router.delete("/:id", protect, deleteUrl);
router.get("/analytics", protect, getUrlAnalytics);
router.get("/public", protect, getPublicUrls);
router.get("/:id/qr", protect, generateUrlQrCode);

module.exports = router;
