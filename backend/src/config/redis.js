const { createClient } = require("redis");
const logger = require("../config/logger");
const client = createClient({
  url: process.env.REDIS_URL || "redis://localhost:6379",
});

client.on("error", (error) => {
  logger.error("Redis error:", error.message);
});

let connectionPromise = null;

const getRedisClient = async () => {
  if (client.isReady) return client;

  if (!connectionPromise) {
    connectionPromise = client
      .connect()
      .catch((error) => {
        throw error;
      })
      .finally(() => {
        connectionPromise = null;
      });
  }

  await connectionPromise;
  return client;
};

const invalidateUrlCache = async (shortCode) => {
  if (!shortCode) return;

  try {
    const redis = await getRedisClient();
    await redis.del(`url:${shortCode}`);
  } catch (error) {
    logger.error("Redis cache invalidation failed:", error.message);
  }
};

module.exports = { getRedisClient, invalidateUrlCache };
