require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const mongoose = require("mongoose");
const path = require("path");
const { connectToMongoDB } = require("./connect");
const urlRoute = require("./routes/url");
const UrlModel = require("./models/url");
const Click = require("./models/click");

const app = express();
const PORT = process.env.PORT || 8001;
const MONGO_URL = process.env.MONGO_URL;

if (process.env.TRUST_PROXY === "1" || process.env.VERCEL === "1") {
    app.set("trust proxy", 1);
}

// Middleware
app.use(helmet());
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
    const entry = await UrlModel.findOneAndUpdate(
        {
            shortId,
            $or: [
                { expiresAt: null },
                { expiresAt: { $gt: new Date() } },
            ],
        },
        {
            $inc: { clickCount: 1 },
        }
    );

    if (!entry) {
        return res.status(404).json({ error: "URL not found" });
    }

    try {
        await Click.create({
            shortId: entry.shortId,
            referrer: req.get("referer")?.slice(0, 512) || null,
            userAgent: req.get("user-agent")?.slice(0, 512) || null,
        });
    } catch (err) {
        console.error("Failed to record click event:", err.message);
    }

    return res.redirect(entry.redirectURL);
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

    const server = app.listen(PORT, () => console.log(`Server started at port: ${PORT}`));

    const shutdown = async (signal) => {
        console.log(`${signal} received. Shutting down gracefully...`);
        server.close(async () => {
            await mongoose.disconnect();
            process.exit(0);
        });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));

    return server;
}

if (require.main === module) {
    startServer().catch((err) => {
        console.error("Failed to start server:", err.message);
        process.exit(1);
    });
}

module.exports = { app, startServer };