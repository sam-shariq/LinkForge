const app = require("./src/app");
const pool = require("./src/config/db");
const PORT = Number(process.env.PORT || 5000);
const dns = require("dns");
dns.setDefaultResultOrder("ipv4first");

async function start() {
  try {
    await pool.query("SELECT 1");
    console.log("Connected to PostgreSQL successfully.");
    app.listen(PORT, "0.0.0.0", () =>
      console.log(`LinkForge API listening on port ${PORT}`),
    );
  } catch (error) {
    console.error("Database connection failed:", error.message);
    process.exit(1);
  }
}
start();
