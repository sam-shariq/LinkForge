const pool = require("../config/db");
const { invalidateUrlCache } = require("../config/redis");

const getAllUsers = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, role, created_at AS "createdAt"
       FROM users
       ORDER BY created_at DESC`,
    );

    return res.status(200).json({
      message: "Users fetched successfully",
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

const getAllPlatformUrls = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT 
         urls.id,
         urls.original_url AS "originalUrl",
         urls.short_code AS "shortCode",
         urls.created_at AS "createdAt",
         urls.expires_at AS "expiresAt",
         users.name AS "createdBy",
         urls.is_public AS "isPublic",
         urls.is_blocked AS "isBlocked",
         CASE
          WHEN urls.is_blocked THEN 'Blocked'
          WHEN urls.expires_at IS NOT NULL
            AND urls.expires_at <= CURRENT_TIMESTAMP THEN 'Expired'
          ELSE 'Active'
         END AS status
       FROM urls
       LEFT JOIN users ON urls.user_id = users.id
       ORDER BY urls.created_at DESC`,
    );

    return res.status(200).json({
      message: "Platform URLs fetched successfully",
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

const getPlatformAnalytics = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
         (SELECT COUNT(*) FROM users) AS "totalUsers",
         (SELECT COUNT(*) FROM urls) AS "totalUrls",
         (SELECT COUNT(*) FROM clicks) AS "totalClicks"`,
    );

    return res.status(200).json({
      message: "Platform analytics fetched successfully",
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const getAllReports = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
         r.id,
         r.reason,
         r.description,
         r.status,
         r.created_at AS "createdAt",
         r.reviewed_at AS "reviewedAt",
         u.short_code AS "shortCode",
         u.original_url AS "originalUrl",
         reporter.email AS "reportedBy",
         reviewer.email AS "reviewedBy"
       FROM url_reports r
       JOIN urls u ON r.url_id = u.id
       LEFT JOIN users reporter ON r.reported_by = reporter.id
       LEFT JOIN users reviewer ON r.reviewed_by = reviewer.id
       ORDER BY r.created_at DESC`,
    );

    return res.status(200).json({
      message: "Reports fetched successfully",
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

const moderateReport = async (req, res, next) => {
  let client;
  let transactionStarted = false;

  try {
    const { id } = req.params;
    const { action } = req.body;

    if (!["reviewed", "dismissed", "block"].includes(action)) {
      return res.status(400).json({
        message: "Invalid moderation action",
      });
    }

    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    const reportResult = await client.query(
      `SELECT id, url_id
       FROM url_reports
       WHERE id = $1
       FOR UPDATE`,
      [id],
    );

    if (reportResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        message: "Report not found",
      });
    }

    const report = reportResult.rows[0];
    let blockedShortCode = null;

    if (action === "block") {
      const blockedUrl = await client.query(
        `UPDATE urls
         SET is_blocked = TRUE
         WHERE id = $1
         RETURNING short_code`,
        [report.url_id],
      );

      blockedShortCode = blockedUrl.rows[0]?.short_code;
    }

    const status = action === "block" ? "actioned" : action;

    const result = await client.query(
      `UPDATE url_reports
       SET status = $1,
           reviewed_at = CURRENT_TIMESTAMP,
           reviewed_by = $2
       WHERE id = $3
       RETURNING id, status, reviewed_at AS "reviewedAt"`,
      [status, req.user.id, id],
    );

    await client.query("COMMIT");
    transactionStarted = false;

    if (action === "block") {
      await invalidateUrlCache(blockedShortCode);
    }

    return res.status(200).json({
      message:
        action === "block"
          ? "URL blocked and report actioned successfully"
          : "Report moderated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        error.rollbackError = rollbackError.message;
      }
    }

    next(error);
  } finally {
    if (client) {
      client.release();
    }
  }
};

module.exports = {
  getAllUsers,
  getAllPlatformUrls,
  getPlatformAnalytics,
  getAllReports,
  moderateReport,
};
