const app = require("./src/app");
const pool = require("./src/config/db");
const PORT = Number(process.env.PORT || 5000);
const dns = require("dns");
const logger = require("./src/config/logger");
dns.setDefaultResultOrder("ipv4first");

async function start() {
  try {
    await pool.query("SELECT 1");
    logger.info("Connected to PostgreSQL successfully");
    logger.info("LinkForge API started", {
      port: PORT,
      environment: process.env.NODE_ENV,
    });

    app.listen(PORT, "0.0.0.0", () =>
      logger.info(`LinkForge API listening on port ${PORT}`),
    );
  } catch (error) {
    logger.error("Database connection failed:", {
      error: error.message,
    });
    process.exit(1);
  }
}
start();
