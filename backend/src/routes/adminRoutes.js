
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

const {
    getAllUsers,
    getAllPlatformUrls,
    getPlatformAnalytics,
    getAllReports,
    moderateReport
} = require("../controllers/adminController");

// All admin routes require authentication and admin privileges
router.use(protect, adminOnly);

router.get("/dashboard", (req, res) => {
    res.status(200).json({
        message: "Welcome to the LinkForge Admin Dashboard",
        admin: req.user
    });
});

router.get("/users", getAllUsers);
router.get("/urls", getAllPlatformUrls);
router.get("/analytics", getPlatformAnalytics);
router.get("/reports", getAllReports);
router.patch("/reports/:id", moderateReport);

module.exports = router;
