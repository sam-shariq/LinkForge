const pool = require("../config/db");

const FEED_URL = "https://phishunt.io/feed.json";
const CACHE_DURATION = 15 * 60 * 1000;
const logger = require("../config/logger");

let cachedDomains = null;
let lastFetchedAt = 0;
let refreshPromise = null;

const normalizeDomain = (value) => {
  if (!value) return null;

  try {
    const hostname = new URL(
      value.includes("://") ? value : `https://${value}`,
    ).hostname.toLowerCase();

    return hostname.replace(/\.$/, "");
  } catch {
    return null;
  }
};

const loadDatabaseCache = async () => {
  const result = await pool.query(
    `SELECT domains, fetched_at
         FROM phishing_feed_cache
         WHERE id = 1`,
  );

  if (result.rows.length === 0) {
    return null;
  }

  const record = result.rows[0];

  cachedDomains = new Set(record.domains);
  lastFetchedAt = new Date(record.fetched_at).getTime();

  return {
    domains: cachedDomains,
    fetchedAt: lastFetchedAt,
  };
};

const refreshPhishingFeed = async () => {
  if (cachedDomains && Date.now() - lastFetchedAt < CACHE_DURATION) {
    return { available: true, stale: false };
  }

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(FEED_URL, {
        headers: {
          "User-Agent": "LinkForge/1.0",
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        throw new Error(`Phishunt returned ${response.status}`);
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Invalid Phishunt feed format");
      }

      const domains = new Set();

      for (const entry of data) {
        const domain = normalizeDomain(entry.domain || entry.url);

        if (domain) {
          domains.add(domain);
        }
      }

      const domainList = [...domains];
      const fetchedAt = new Date();

      // Persist the refreshed feed in PostgreSQL
      await pool.query(
        `INSERT INTO phishing_feed_cache
                    (id, domains, fetched_at)
                 VALUES (1, $1::jsonb, $2)
                 ON CONFLICT (id)
                 DO UPDATE SET
                    domains = EXCLUDED.domains,
                    fetched_at = EXCLUDED.fetched_at`,
        [JSON.stringify(domainList), fetchedAt],
      );

      cachedDomains = domains;
      lastFetchedAt = fetchedAt.getTime();

      return { available: true, stale: false };
    } catch (error) {
      logger.error("Phishunt Feed Refresh Error:", error.message);

      // Try loading previously saved data
      if (!cachedDomains) {
        try {
          await loadDatabaseCache();
        } catch (dbError) {
          logger.error("Database Cache Error:", dbError.message);
        }
      }

      return {
        available: false,
        stale: cachedDomains !== null,
      };
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

const checkUrlSafety = async (url) => {
  try {
    const hostname = normalizeDomain(url);

    if (!hostname) {
      return {
        status: "unsafe",
        threats: ["INVALID_URL"],
      };
    }

    const feedStatus = await refreshPhishingFeed();

    if (cachedDomains) {
      const isFlagged = [...cachedDomains].some(
        (domain) => hostname === domain || hostname.endsWith("." + domain),
      );

      // A positive match remains useful even if the feed is stale
      if (isFlagged) {
        return {
          status: "unsafe",
          threats: ["PHISHING"],
          flaggedDomain: hostname,
          feedStale: feedStatus.stale,
        };
      }
    }

    // Never claim a destination is safe using an expired feed
    if (!feedStatus.available) {
      return {
        status: "unavailable",
        threats: [],
      };
    }

    return {
      status: "safe",
      threats: [],
    };
  } catch (error) {
    logger.error("URL Safety Check Error:", error.message);

    return {
      status: "unavailable",
      threats: [],
    };
  }
};

module.exports = { checkUrlSafety };
