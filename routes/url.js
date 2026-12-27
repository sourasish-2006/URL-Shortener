const express = require("express");
const { handleGenerateShortURL, handleUrlHome } = require("../controllers/url");

const router = express.Router();

router.get("/", handleUrlHome);
router.post("/", handleGenerateShortURL);

module.exports = router;