require("dotenv").config();
const { app } = require("../index");
const { connectToMongoDB } = require("../connect");

function sendJson(res, statusCode, payload) {
    res.statusCode = statusCode;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(payload));
}

module.exports = async (req, res) => {
    const mongoUrl = process.env.MONGO_URL;
    if (!mongoUrl) {
        return sendJson(res, 500, { error: "MONGO_URL is not configured on the server" });
    }

    try {
        await connectToMongoDB(mongoUrl);
    } catch (err) {
        console.error("MongoDB connection failed:", err.message);
        return sendJson(res, 503, { error: "Database connection unavailable" });
    }

    return app(req, res);
};
