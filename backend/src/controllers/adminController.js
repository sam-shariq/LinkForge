
const pool = require("../config/db");

// Get all registered users
const getAllUsers = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, name, email, role, created_at AS "createdAt"
             FROM users
             ORDER BY created_at DESC`
        );

        return res.status(200).json({
            message: "Users fetched successfully",
            data: result.rows
        });

    } catch (error) {
        console.error("Get Users Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

// Get all URLs across the platform
const getAllPlatformUrls = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                urls.id,
                urls.original_url AS "originalUrl",
                urls.short_code AS "shortCode",
                urls.created_at AS "createdAt",
                urls.expires_at AS "expiresAt",
                users.email AS "createdBy"
             FROM urls
             LEFT JOIN users ON urls.user_id = users.id
             ORDER BY urls.created_at DESC`
        );

        return res.status(200).json({
            message: "Platform URLs fetched successfully",
            data: result.rows
        });

    } catch (error) {
        console.error("Get Platform URLs Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

// Get platform-wide analytics
const getPlatformAnalytics = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                (SELECT COUNT(*) FROM users) AS "totalUsers",
                (SELECT COUNT(*) FROM urls) AS "totalUrls",
                (SELECT COUNT(*) FROM clicks) AS "totalClicks"`
        );

        return res.status(200).json({
            message: "Platform analytics fetched successfully",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Platform Analytics Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


const getAllReports = async (req, res) => {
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
             ORDER BY r.created_at DESC`
        );

        return res.status(200).json({
            message: "Reports fetched successfully",
            data: result.rows
        });

    } catch (error) {
        console.error("Get Reports Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

const moderateReport = async (req, res) => {
    const client = await pool.connect();

    try {
        const { id } = req.params;
        const { action } = req.body;

        if (!["reviewed", "dismissed", "block"].includes(action)) {
            return res.status(400).json({
                message: "Invalid moderation action"
            });
        }

        await client.query("BEGIN");

        const reportResult = await client.query(
            `SELECT id, url_id
             FROM url_reports
             WHERE id = $1
             FOR UPDATE`,
            [id]
        );

        if (reportResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Report not found"
            });
        }

        const report = reportResult.rows[0];

        if (action === "block") {
            await client.query(
                "UPDATE urls SET is_blocked = TRUE WHERE id = $1",
                [report.url_id]
            );
        }

        const status = action === "block" ? "actioned" : action;

        const result = await client.query(
            `UPDATE url_reports
             SET status = $1,
                 reviewed_at = CURRENT_TIMESTAMP,
                 reviewed_by = $2
             WHERE id = $3
             RETURNING id, status, reviewed_at AS "reviewedAt"`,
            [status, req.user.id, id]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            message: action === "block"
                ? "URL blocked and report actioned successfully"
                : "Report moderated successfully",
            data: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Moderate Report Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });

    } finally {
        client.release();
    }
};


module.exports = {
    getAllUsers,
    getAllPlatformUrls,
    getPlatformAnalytics,
    getAllReports,
    moderateReport
};
