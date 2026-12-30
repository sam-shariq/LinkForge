const express = require("express");
const router = express.Router();
const { authLimiter } = require("../middleware/rateLimitMiddleware");

const {
    registerUser,
    loginUser
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/validationMiddleware");

const {
    registerValidation,
    loginValidation
} = require("../validators/authValidators");

router.post("/register", authLimiter, registerValidation, validateRequest, registerUser);
router.post("/login", authLimiter, loginValidation, validateRequest, loginUser);

router.get("/me", protect, (req, res) => {
    res.status(200).json({
        message: "Authenticated successfully",
        user: req.user
    });
});

module.exports = router;