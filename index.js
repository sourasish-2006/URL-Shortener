require("dotenv").config();
const express = require("express");
const path = require("path");
const { connectToMongoDB } = require("./connect");
const urlRoute = require("./routes/url");
const URL = require("./models/url");

const app = express();
const PORT = process.env.PORT || 8001;
const MONGO_URL = process.env.MONGO_URL;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "public"))); // Serves our frontend

// Routes
app.get("/health", (req, res) => res.json({ status: "ok" }));
app.get("/favicon.ico", (req, res) => res.status(204).end());
app.use("/url", urlRoute);

// Redirection Route
app.get("/:shortId", async (req, res) => {
    const shortId = req.params.shortId;
    const entry = await URL.findOneAndUpdate(
        {
            shortId,
            $or: [
                { expiresAt: null },
                { expiresAt: { $gt: new Date() } },
            ],
        },
        {
            $push: {
                visitHistory: { timestamp: Date.now() },
            },
        }
    );

    if (entry) {
        res.redirect(entry.redirectURL);
    } else {
        res.status(404).json({ error: "URL not found" });
    }
});

// Global Error Handler (MUST be after all routes)
app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ error: "Invalid JSON payload" });
    }
    console.error(err);
    return res.status(500).json({ error: "Internal server error" });
});

async function startServer() {
    if (!MONGO_URL) {
        throw new Error("MONGO_URL is not set in environment variables");
    }

    await connectToMongoDB(MONGO_URL);
    console.log("MongoDB Connected");

    app.listen(PORT, () => console.log(`Server started at port: ${PORT}`));
}

startServer().catch((err) => {
    console.error("Failed to start server:", err.message);
    process.exit(1);
});