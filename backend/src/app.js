const express = require("express");
const helmet = require("helmet");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const urlRoutes = require("./routes/urlRoutes");
const previewRoutes = require("./routes/previewRoutes");
const { redirectUrl } = require("./controllers/urlController");
const { generalLimiter } = require("./middleware/rateLimitMiddleware");

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));
app.get("/", (_req, res) => res.send("Welcome to LinkForge!"));

app.use("/api", generalLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/urls", urlRoutes);
app.use("/api/preview", previewRoutes);
app.use("/api/admin", adminRoutes);

// Keep this after API routes: unmatched paths are treated as public short codes.
app.get("/:shortCode", redirectUrl);

app.use((_req, res) => res.status(404).json({ message: "Route not found" }));
app.use((err, _req, res, _next) => {
  console.error("Application Error:", err);
  res.status(500).json({ message: "Internal server error" });
});
module.exports = app;
