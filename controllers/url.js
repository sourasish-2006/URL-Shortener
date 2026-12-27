const crypto = require("crypto");
const URL = require("../models/url");
function isValidHttpUrl(value) {
    if (typeof value !== 'string') return false;
    try {
        const parsed = new URL(value.trim());
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch (error) {
        return false;
    }
}
async function handleGenerateShortURL(req, res) {
    const { url } = req.body ?? {};
    if (!isValidHttpUrl(url)) {
        return res.status(400).json({ error: "A valid http(s) URL is required" });
    }
    const cleanUrl = url.trim();
    const MAX_RETRIES = 5;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        const shortId = crypto.randomBytes(4).toString("hex");
        try {
            await URL.create({
                shortId,
                redirectURL: cleanUrl,
                visitHistory: [],
            });
            return res.status(201).json({ id: shortId });
        } catch (err) {
            if (err.code === 11000) continue;
            throw err;
        }
    }
    return res.status(500).json({ error: "Could not generate a unique short ID. Please try again." });
}

function handleUrlHome(req, res) {
    return res.json({
        message: "URL shortener API is running",
        endpoints: {
            create: "POST /url",
        },
    });
}

module.exports = {
    handleGenerateShortURL,
    handleUrlHome,
};
