
const crypto = require("crypto");
const pool = require("../config/db");
const { checkUrlSafety } = require("../services/urlSecurityService");
const QRCode = require("qrcode");

// Helper to construct short URLs
const getShortUrl = (shortCode) => {
    const baseUrl = process.env.APP_BASE_URL || "http://localhost:5000";

    return `${baseUrl.replace(/\/+$/, "")}/${shortCode}`;
};


// 1. CREATE SHORT URL
const createUrl = async (req, res) => {
    try {
        const { originalUrl, customAlias, expiresAt } = req.body;

        // Validate original URL
        if (!originalUrl || typeof originalUrl !== "string") {
            return res.status(400).json({
                message: "Original URL is required"
            });
        }

        let parsedUrl;

        try {
            parsedUrl = new URL(originalUrl.trim());
        } catch {
            return res.status(400).json({
                message: "Invalid URL"
            });
        }

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            return res.status(400).json({
                message: "Only HTTP and HTTPS URLs are allowed"
            });
        }

        // Validate expiration date
        let expiryDate = null;

        if (expiresAt !== undefined && expiresAt !== null && expiresAt !== "") {
            expiryDate = new Date(expiresAt);

            if (isNaN(expiryDate.getTime())) {
                return res.status(400).json({
                    message: "Invalid expiration date"
                });
            }

            if (expiryDate <= new Date()) {
                return res.status(400).json({
                    message: "Expiration date must be in the future"
                });
            }
        }

        // Generate or validate custom alias
        let shortCode;

        if (customAlias !== undefined && customAlias !== null && customAlias !== "") {
            if (typeof customAlias !== "string") {
                return res.status(400).json({
                    message: "Custom alias must be a string"
                });
            }

            const alias = customAlias.trim().toLowerCase();

            if (!/^[a-z0-9_-]{3,20}$/.test(alias)) {
                return res.status(400).json({
                    message: "Alias must be 3-20 characters and contain only letters, numbers, hyphens or underscores"
                });
            }

            shortCode = alias;
        } else {
            shortCode = crypto.randomBytes(4).toString("hex");
        }

        // Insert URL into PostgreSQL
        const result = await pool.query(
            `INSERT INTO urls
                (original_url, short_code, expires_at, user_id)
             VALUES ($1, $2, $3, $4)
             RETURNING id,
                       original_url AS "originalUrl",
                       short_code AS "shortCode",
                       created_at AS "createdAt",
                       expires_at AS "expiresAt"`,
            [originalUrl.trim(), shortCode, expiryDate, req.user.id]
        );

        const newUrl = {
            ...result.rows[0],
            shortUrl: getShortUrl(result.rows[0].shortCode)
        };

        return res.status(201).json({
            message: "URL shortened successfully",
            data: newUrl
        });

    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "This short alias is already taken"
            });
        }

        console.error("Create URL Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


// 2. GET ALL URLS BELONGING TO LOGGED-IN USER
const getAllUrls = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id,
                    original_url AS "originalUrl",
                    short_code AS "shortCode",
                    created_at AS "createdAt",
                    expires_at AS "expiresAt"
             FROM urls
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [req.user.id]
        );

        const urls = result.rows.map(url => ({
            ...url,
            shortUrl: getShortUrl(url.shortCode)
        }));

        return res.status(200).json({
            count: urls.length,
            data: urls
        });

    } catch (error) {
        console.error("Get URLs Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


// 3. REDIRECT SHORT URL
const redirectUrl = async (req, res) => {
    try {
        const { shortCode } = req.params;

        const result = await pool.query(
            `SELECT id, original_url, expires_at, is_blocked
             FROM urls
             WHERE short_code = $1`,
            [shortCode]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Short URL not found"
            });
        }

        const url = result.rows[0];

        // Check whether URL is blocked
        if (url.is_blocked) {
            return res.status(403).json({
                message: "This URL has been blocked by LinkForge administrators."
            });
        }

        // Check expiration
        if (url.expires_at && new Date(url.expires_at) <= new Date()) {
            return res.status(410).json({
                message: "This short URL has expired"
            });
        }

        // Check phishing intelligence feed
        const safetyCheck = await checkUrlSafety(url.original_url);

        if (safetyCheck.status === "unsafe") {
            return res.status(403).json({
                message: "This destination has been flagged as suspicious.",
                threats: safetyCheck.threats
            });
        }

        // Record successful redirect
        await pool.query(
            "INSERT INTO clicks (url_id) VALUES ($1)",
            [url.id]
        );

        return res.redirect(302, url.original_url);

    } catch (error) {
        console.error("Redirect Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


// 4. PUBLIC DESTINATION PREVIEW
const previewUrl = async (req, res) => {
    try {
        const { shortCode } = req.params;

        const result = await pool.query(
            `SELECT
                id,
                original_url,
                short_code,
                created_at,
                expires_at,
                is_blocked
             FROM urls
             WHERE short_code = $1`,
            [shortCode]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Short URL not found"
            });
        }

        const url = result.rows[0];

        if (url.is_blocked) {
            return res.status(403).json({
                message: "This short URL has been blocked by LinkForge administrators.",
                data: {
                    shortCode: url.short_code,
                    blocked: true
                }
            });
        }

        const isExpired =
            url.expires_at &&
            new Date(url.expires_at) <= new Date();

        if (isExpired) {
            return res.status(410).json({
                message: "This short URL has expired",
                data: {
                    shortCode: url.short_code,
                    expired: true,
                    expiresAt: url.expires_at
                }
            });
        }

        // Check destination safety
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
                    flaggedDomain: safetyCheck.flaggedDomain || null
                }
            }
        });

    } catch (error) {
        console.error("URL Preview Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


// 5. UPDATE URL
const updateUrl = async (req, res) => {
    try {
        const { id } = req.params;
        const { originalUrl } = req.body;

        if (!originalUrl || typeof originalUrl !== "string") {
            return res.status(400).json({
                message: "Original URL is required"
            });
        }

        let parsedUrl;

        try {
            parsedUrl = new URL(originalUrl.trim());
        } catch {
            return res.status(400).json({
                message: "Invalid URL"
            });
        }

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            return res.status(400).json({
                message: "Only HTTP and HTTPS URLs are allowed"
            });
        }

        const result = await pool.query(
            `UPDATE urls
             SET original_url = $1
             WHERE id = $2 AND user_id = $3
             RETURNING id,
                       original_url AS "originalUrl",
                       short_code AS "shortCode",
                       created_at AS "createdAt",
                       expires_at AS "expiresAt"`,
            [originalUrl.trim(), id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "URL not found"
            });
        }

        const updatedUrl = {
            ...result.rows[0],
            shortUrl: getShortUrl(result.rows[0].shortCode)
        };

        return res.status(200).json({
            message: "URL updated successfully",
            data: updatedUrl
        });

    } catch (error) {
        console.error("Update URL Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


// 6. DELETE URL
const deleteUrl = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `DELETE FROM urls
             WHERE id = $1 AND user_id = $2
             RETURNING id`,
            [id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "URL not found"
            });
        }

        return res.status(200).json({
            message: "URL deleted successfully"
        });

    } catch (error) {
        console.error("Delete URL Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


// 7. USER URL ANALYTICS
const getUrlAnalytics = async (req, res) => {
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
            [req.user.id]
        );

        return res.status(200).json({
            message: "Analytics fetched successfully",
            data: result.rows
        });

    } catch (error) {
        console.error("Analytics Error:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


// 8. GENERATE QR CODE
const generateUrlQrCode = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `SELECT id, short_code, is_blocked
             FROM urls
             WHERE id = $1 AND user_id = $2`,
            [id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "URL not found"
            });
        }

        const url = result.rows[0];

        if (url.is_blocked) {
            return res.status(403).json({
                message: "Cannot generate a QR code for a blocked URL"
            });
        }

        const shortUrl = getShortUrl(url.short_code);

        const qrCodeBuffer = await QRCode.toBuffer(shortUrl, {
            type: "png",
            width: 500,
            margin: 2,
            errorCorrectionLevel: "H"
        });

        res.setHeader("Content-Type", "image/png");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="linkforge-qr-${url.short_code}.png"`
        );
        res.setHeader("Cache-Control", "private, no-store");

        return res.status(200).send(qrCodeBuffer);

    } catch (error) {
        console.error("QR Generation Error:", error);

        return res.status(500).json({
            message: "Could not generate QR code"
        });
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
    generateUrlQrCode
};
