const mongoose = require("mongoose");

const globalCache = globalThis.__mongooseCache ?? { conn: null, promise: null };
globalThis.__mongooseCache = globalCache;

async function connectToMongoDB(url) {
    if (mongoose.connection.readyState === 1 && globalCache.conn) {
        return globalCache.conn;
    }

    if (mongoose.connection.readyState === 0) {
        globalCache.conn = null;
        globalCache.promise = null;
    }

    if (!globalCache.promise) {
        globalCache.promise = mongoose
            .connect(url, {
                bufferCommands: false,
            })
            .then((mongooseInstance) => {
                globalCache.conn = mongooseInstance;
                return mongooseInstance;
            })
            .catch((err) => {
                globalCache.promise = null;
                globalCache.conn = null;
                throw err;
            });
    }

    return globalCache.promise;
}

module.exports = {
    connectToMongoDB,
};
