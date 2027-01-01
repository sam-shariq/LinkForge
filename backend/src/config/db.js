require("dotenv").config();
const { Pool } = require("pg");
const logger = require("./logger");
const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || "linkforge_db",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});
pool.on("error", (error) => {
  logger.error("Unexpected PostgreSQL pool error", {
    error: error.message,
  });
});
module.exports = pool;
