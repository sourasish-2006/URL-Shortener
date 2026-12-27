const UrlModel = require("../models/url");
const Click = require("../models/click");
const { generateShortId } = require("../utils/shortId");

const RESERVED_SLUGS = new Set(["url", "health", "favicon.ico", "api", "admin"]);
const CUSTOM_ALIAS_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;

function isValidHttpUrl(value) {
    if (typeof value !== "string") return false;
    try {
        const parsed = new URL(value.trim());
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
}

async function handleGenerateShortURL(req, res) {
    const { url, customAlias, expiresInDays } = req.body ?? {};
    if (!isValidHttpUrl(url)) {
        return res.status(400).json({ error: "A valid http(s) URL is required" });
    }
    const cleanUrl = url.trim();

    let expiresAt = null;
    if (expiresInDays !== undefined && expiresInDays !== null && expiresInDays !== "") {
        const days = Number(expiresInDays);
        if (!Number.isFinite(days) || days <= 0 || days > 365) {
            return res.status(400).json({ error: "expiresInDays must be a number between 1 and 365" });
        }
        expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    }

    if (customAlias !== undefined && customAlias !== null && customAlias !== "") {
        if (typeof customAlias !== "string") {
            return res.status(400).json({ error: "customAlias must be a string" });
        }
        const alias = customAlias.trim();
        if (!CUSTOM_ALIAS_REGEX.test(alias)) {
            return res.status(400).json({
                error: "Custom alias must be 3-32 characters (letters, numbers, -, _)",
            });
        }
        if (RESERVED_SLUGS.has(alias.toLowerCase())) {
            return res.status(400).json({ error: "That alias is reserved" });
        }
        try {
            await UrlModel.create({
                shortId: alias,
                redirectURL: cleanUrl,
                clickCount: 0,
                expiresAt,
            });
            return res.status(201).json({ id: alias, expiresAt });
        } catch (err) {
            if (err.code === 11000) {
                return res.status(409).json({ error: "Custom alias is already taken" });
            }
            throw err;
        }
    }

    const MAX_RETRIES = 5;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        const shortId = generateShortId(7);
        try {
            await UrlModel.create({
                shortId,
                redirectURL: cleanUrl,
                clickCount: 0,
                expiresAt,
            });
            return res.status(201).json({ id: shortId, expiresAt });
        } catch (err) {
            if (err.code === 11000) continue;
            throw err;
        }
    }
    return res.status(500).json({ error: "Could not generate a unique short ID. Please try again." });
}

async function handleGetAnalytics(req, res) {
    const entry = await UrlModel.findOne({ shortId: req.params.shortId });
    if (!entry) {
        return res.status(404).json({ error: "URL not found" });
    }
    const recentClicks = await Click.find({ shortId: entry.shortId })
        .sort({ timestamp: -1 })
        .limit(50)
        .select("-_id -__v")
        .lean();

    return res.json({
        shortId: entry.shortId,
        redirectURL: entry.redirectURL,
        totalClicks: entry.clickCount ?? 0,
        createdAt: entry.createdAt,
        expiresAt: entry.expiresAt,
        recentClicks,
    });
}

async function handleListURLs(req, res) {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const [urls, total] = await Promise.all([
        UrlModel.find({}, { __v: 0 })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
        UrlModel.countDocuments(),
    ]);

    return res.json({ page, limit, total, urls });
}

async function handleDeleteURL(req, res) {
    const deleted = await UrlModel.findOneAndDelete({ shortId: req.params.shortId });
    if (!deleted) {
        return res.status(404).json({ error: "URL not found" });
    }
    const clickResult = await Click.deleteMany({ shortId: deleted.shortId });
    return res.json({
        message: "URL deleted",
        shortId: deleted.shortId,
        deletedClicks: clickResult.deletedCount,
    });
}

function handleUrlHome(req, res) {
    return res.json({
        message: "URL shortener API is running",
        endpoints: {
            create: "POST /url",
            list: "GET /url/all?page=1&limit=10",
            analytics: "GET /url/analytics/:shortId",
            delete: "DELETE /url/:shortId",
        },
    });
}

module.exports = {
    handleGenerateShortURL,
    handleGetAnalytics,
    handleListURLs,
    handleDeleteURL,
    handleUrlHome,
};
