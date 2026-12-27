const mongoose = require("mongoose");

const clickSchema = new mongoose.Schema({
    shortId: {
        type: String,
        required: true,
        index: true,
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true,
    },
    referrer: {
        type: String,
        default: null,
        maxlength: 512,
    },
    userAgent: {
        type: String,
        default: null,
        maxlength: 512,
    },
});

const Click = mongoose.model("click", clickSchema);
module.exports = Click;
