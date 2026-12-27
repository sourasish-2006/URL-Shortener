const mongoose = require("mongoose");

const urlSchema = new mongoose.Schema(
    {
        expiresAt: {
            type: Date,
            default: null,
            index: { expireAfterSeconds: 0 },
        },
        shortId: {
            type: String,
            required: true,
            unique: true,
        },
        redirectURL: {
            type: String,
            required: true,
        },
        visitHistory: [{ timestamp: { type: Number } }],
    },
    { timestamps: true }
);

const URL = mongoose.model("url", urlSchema);
module.exports = URL;