const crypto = require("crypto");
const pool = require("../config/db");
const { checkUrlSafety } = require("../services/urlSecurityService");
const QRCode = require("qrcode");
const { getRedisClient, invalidateUrlCache } = require("../config/redis");
const logger = require("../config/logger");

const AppError = require("../utils/AppError");

const getShortUrl = (shortCode) => {
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:5000";

  return `${baseUrl.replace(/\/+$/, "")}/${shortCode}`;
};

// CREATE SHORT URL
const createUrl = async (req, res, next) => {
  try {
    const { originalUrl, customAlias, expiresAt, isPublic = true } = req.body;
    if (!originalUrl || typeof originalUrl !== "string") {
      return res.status(400).json({
        message: "Original URL is required",
      });
    }

    let parsedUrl;

    try {
      parsedUrl = new URL(originalUrl.trim());
    } catch {
      return res.status(400).json({
        message: "Invalid URL",
      });
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return res.status(400).json({
        message: "Only HTTP and HTTPS URLs are allowed",
      });
    }

    // Validate expiration date
    let expiryDate = null;

    if (expiresAt !== undefined && expiresAt !== null && expiresAt !== "") {
      expiryDate = new Date(expiresAt);

      if (isNaN(expiryDate.getTime())) {
        return res.status(400).json({
          message: "Invalid expiration date",
        });
      }

      if (expiryDate <= new Date()) {
        return res.status(400).json({
          message: "Expiration date must be in the future",
        });
      }
    }

    // Generate or validate custom alias
    let shortCode;

    if (
      customAlias !== undefined &&
      customAlias !== null &&
      customAlias !== ""
    ) {
      if (typeof customAlias !== "string") {
        return res.status(400).json({
          message: "Custom alias must be a string",
        });
      }

      const alias = customAlias.trim().toLowerCase();

      if (!/^[a-z0-9_-]{3,20}$/.test(alias)) {
        return res.status(400).json({
          message:
            "Alias must be 3-20 characters and contain only letters, numbers, hyphens or underscores",
        });
      }

      shortCode = alias;
    } else {
      shortCode = crypto.randomBytes(4).toString("hex");
    }

    // Insert URL into PostgreSQL
    const result = await pool.query(
      `INSERT INTO urls
   (original_url, short_code, expires_at, user_id, is_public)
   VALUES ($1, $2, $3, $4, $5)
   RETURNING id,
             original_url AS "originalUrl",
             short_code AS "shortCode",
             created_at AS "createdAt",
             expires_at AS "expiresAt",
             is_public AS "isPublic"`,
      [originalUrl.trim(), shortCode, expiryDate, req.user.id, isPublic],
    );

    const newUrl = {
      ...result.rows[0],
      shortUrl: getShortUrl(result.rows[0].shortCode),
    };

    return res.status(201).json({
      message: "URL shortened successfully",
      data: newUrl,
    });
  } catch (error) {
    if (error.code === "23505") {
      return next(new AppError("This short alias is already taken", 409));
    }
    next(error);
  }
};

// GET ALL URLS BELONGING TO LOGGED-IN USER
const getAllUrls = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id,
                    original_url AS "originalUrl",
                    short_code AS "shortCode",
                    created_at AS "createdAt",
                    expires_at AS "expiresAt",
                    is_public AS "isPublic"
             FROM urls
             WHERE user_id = $1
             ORDER BY created_at DESC`,
      [req.user.id],
    );

    const urls = result.rows.map((url) => ({
      ...url,
      shortUrl: getShortUrl(url.shortCode),
    }));

    return res.status(200).json({
      count: urls.length,
      data: urls,
    });
  } catch (error) {
    next(error);
  }
};

const getPublicUrls = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
        urls.id,
        urls.original_url AS "originalUrl",
        urls.short_code AS "shortCode",
        urls.created_at AS "createdAt",
        urls.expires_at AS "expiresAt",
        urls.is_public AS "isPublic",
        users.name AS "createdBy"
      FROM urls
      LEFT JOIN users ON urls.user_id = users.id
      WHERE urls.is_public = TRUE
        AND urls.user_id IS DISTINCT FROM $1
        AND urls.is_blocked = FALSE
        AND (urls.expires_at IS NULL
          OR urls.expires_at > CURRENT_TIMESTAMP)
      ORDER BY urls.created_at DESC`,
      [req.user.id],
    );

    const urls = result.rows.map((url) => ({
      ...url,
      shortUrl: getShortUrl(url.shortCode),
    }));

    return res.status(200).json({
      count: urls.length,
      data: urls,
    });
  } catch (error) {
    next(error);
  }
};

// REDIRECT SHORT URL
const redirectUrl = async (req, res, next) => {
  try {
    const { shortCode } = req.params;
    const cacheKey = `url:${shortCode}`;
    let url = null;

    try {
      const redis = await getRedisClient();
      const cachedUrl = await redis.get(cacheKey);

      if (cachedUrl) {
        url = JSON.parse(cachedUrl);
      }
    } catch (error) {
      logger.error("Redis read failed:", error.message);
    }

    if (!url) {
      const result = await pool.query(
        `SELECT id, original_url, expires_at, is_blocked
                 FROM urls
                 WHERE short_code = $1`,
        [shortCode],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: "Short URL not found",
        });
      }

      url = result.rows[0];

      try {
        const redis = await getRedisClient();
        await redis.set(cacheKey, JSON.stringify(url), {
          EX: 60,
        });
      } catch (error) {
        logger.error("Redis write failed:", error.message);
      }
    }

    if (url.is_blocked) {
      return res.status(403).json({
        message: "This URL has been blocked by LinkForge administrators.",
      });
    }

    if (url.expires_at && new Date(url.expires_at) <= new Date()) {
      return res.status(410).json({
        message: "This short URL has expired",
      });
    }

    const safetyCheck = await checkUrlSafety(url.original_url);

    if (safetyCheck.status === "unsafe") {
      return res.status(403).json({
        message: "This destination has been flagged as suspicious.",
        threats: safetyCheck.threats,
      });
    }

    await pool.query("INSERT INTO clicks (url_id) VALUES ($1)", [url.id]);
    return res.redirect(302, url.original_url);
  } catch (error) {
    next(error);
  }
};

// PREVIEW
const previewUrl = async (req, res, next) => {
  try {
    const { shortCode } = req.params;

    const result = await pool.query(
      `SELECT id, original_url, short_code, created_at,
                    expires_at, is_blocked
             FROM urls
             WHERE short_code = $1`,
      [shortCode],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Short URL not found",
      });
    }

    const url = result.rows[0];

    if (url.is_blocked) {
      return res.status(403).json({
        message: "This short URL has been blocked by LinkForge administrators.",
        data: {
          shortCode: url.short_code,
          blocked: true,
        },
      });
    }

    const isExpired = url.expires_at && new Date(url.expires_at) <= new Date();

    if (isExpired) {
      return res.status(410).json({
        message: "This short URL has expired",
        data: {
          shortCode: url.short_code,
          expired: true,
          expiresAt: url.expires_at,
        },
      });
    }

    const safetyCheck = await checkUrlSafety(url.original_url);

    return res.status(200).json({
      message: "URL preview generated successfully",
      data: {
        shortCode: url.short_code,
        shortUrl: getShortUrl(url.short_code),
        originalUrl: url.original_url,
        createdAt: url.created_at,
        expiresAt: url.expires_at,
        expired: false,
        security: {
          status: safetyCheck.status,
          threats: safetyCheck.threats,
          flaggedDomain: safetyCheck.flaggedDomain || null,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE URL
const updateUrl = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { originalUrl, isPublic } = req.body;

    if (originalUrl === undefined && isPublic === undefined) {
      return next(
        new AppError("Provide a destination URL or visibility setting", 400),
      );
    }

    if (originalUrl !== undefined) {
      if (typeof originalUrl !== "string" || !originalUrl.trim()) {
        return next(new AppError("Original URL cannot be empty", 400));
      }

      let parsedUrl;
      try {
        parsedUrl = new URL(originalUrl.trim());
      } catch {
        return next(new AppError("Invalid URL", 400));
      }

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return next(new AppError("Only HTTP and HTTPS URLs are allowed", 400));
      }
    }

    const result = await pool.query(
      `UPDATE urls
       SET original_url = COALESCE($1, original_url),
           is_public = COALESCE($2, is_public)
       WHERE id = $3 AND user_id = $4
       RETURNING id,
                 original_url AS "originalUrl",
                 short_code AS "shortCode",
                 created_at AS "createdAt",
                 expires_at AS "expiresAt",
                 is_public AS "isPublic"`,
      [originalUrl?.trim() || null, isPublic ?? null, id, req.user.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "URL not found",
      });
    }

    await invalidateUrlCache(result.rows[0].shortCode);

    const updatedUrl = {
      ...result.rows[0],
      shortUrl: getShortUrl(result.rows[0].shortCode),
    };

    return res.status(200).json({
      message: "URL updated successfully",
      data: updatedUrl,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE URL
const deleteUrl = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `DELETE FROM urls
             WHERE id = $1 AND user_id = $2
             RETURNING id, short_code`,
      [id, req.user.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "URL not found",
      });
    }

    await invalidateUrlCache(result.rows[0].short_code);

    return res.status(200).json({
      message: "URL deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

// USER URL ANALYTICS
const getUrlAnalytics = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
                u.id,
                u.short_code AS "shortCode",
                u.original_url AS "originalUrl",
                COUNT(c.id) AS "totalClicks"
             FROM urls u
             LEFT JOIN clicks c ON u.id = c.url_id
             WHERE u.user_id = $1
             GROUP BY u.id
             ORDER BY COUNT(c.id) DESC`,
      [req.user.id],
    );

    return res.status(200).json({
      message: "Analytics fetched successfully",
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

// GENERATE QR CODE
const generateUrlQrCode = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT id, short_code, is_blocked
             FROM urls
             WHERE id = $1 AND user_id = $2`,
      [id, req.user.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "URL not found",
      });
    }

    const url = result.rows[0];

    if (url.is_blocked) {
      return res.status(403).json({
        message: "Cannot generate a QR code for a blocked URL",
      });
    }

    const shortUrl = getShortUrl(url.short_code);

    const qrCodeBuffer = await QRCode.toBuffer(shortUrl, {
      type: "png",
      width: 500,
      margin: 2,
      errorCorrectionLevel: "H",
    });

    res.setHeader("Content-Type", "image/png");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="linkforge-qr-${url.short_code}.png"`,
    );
    res.setHeader("Cache-Control", "private, no-store");

    return res.status(200).send(qrCodeBuffer);
  } catch (error) {
    next(error);
  }
};

// EXPORT CONTROLLERS
module.exports = {
  createUrl,
  getAllUrls,
  redirectUrl,
  previewUrl,
  updateUrl,
  deleteUrl,
  getUrlAnalytics,
  generateUrlQrCode,
  getPublicUrls,
};
