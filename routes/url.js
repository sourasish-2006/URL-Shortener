const express = require("express");
const { rateLimit } = require("express-rate-limit");
const {
    handleGenerateShortURL,
    handleGetAnalytics,
    handleListURLs,
    handleDeleteURL,
    handleUrlHome,
} = require("../controllers/url");

const createUrlLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many URLs created from this IP. Please try again in a minute." },
});

const router = express.Router();

router.get("/", handleUrlHome);
router.post("/", createUrlLimiter, handleGenerateShortURL);
router.get("/all", handleListURLs);
router.get("/analytics/:shortId", handleGetAnalytics);
router.delete("/:shortId", handleDeleteURL);

module.exports = router;