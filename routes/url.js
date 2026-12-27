const express = require("express");
const {
    handleGenerateShortURL,
    handleGetAnalytics,
    handleListURLs,
    handleDeleteURL,
    handleUrlHome,
} = require("../controllers/url");

const router = express.Router();

router.get("/", handleUrlHome);
router.post("/", handleGenerateShortURL);
router.get("/all", handleListURLs);
router.get("/analytics/:shortId", handleGetAnalytics);
router.delete("/:shortId", handleDeleteURL);

module.exports = router;