const pool = require("../config/db");

const reportUrl = async (req, res) => {
    try {
        const { shortCode } = req.params;
        const { reason, description } = req.body;

        const allowedReasons = [
            "phishing",
            "malware",
            "scam",
            "spam",
            "other"
        ];

        if (!allowedReasons.includes(reason)) {
            return res.status(400).json({
                message: "Invalid report reason"
            });
        }

        if (
            description !== undefined &&
            (typeof description !== "string" || description.length > 1000)
        ) {
            return res.status(400).json({
                message: "Description must be a string of at most 1000 characters"
            });
        }

        const urlResult = await pool.query(
            `SELECT id, is_blocked
             FROM urls
             WHERE short_code = $1`,
            [shortCode]
        );

        if (urlResult.rows.length === 0) {
            return res.status(404).json({
                message: "Short URL not found"
            });
        }

        const url = urlResult.rows[0];

        const result = await pool.query(
            `INSERT INTO url_reports (url_id, reason, description)
             VALUES ($1, $2, $3)
             RETURNING id, reason, status, created_at AS "createdAt"`,
            [
                url.id,
                reason,
                description?.trim() || null
            ]
        );

        return res.status(201).json({
            message: "Report submitted successfully",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Report URL Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

module.exports = { reportUrl };
