const { describe, it, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const mongoose = require("mongoose");
const handler = require("../api/index");

describe("Vercel serverless handler (api/index.js)", () => {
    const originalMongoUrl = process.env.MONGO_URL;

    after(async () => {
        if (originalMongoUrl !== undefined) {
            process.env.MONGO_URL = originalMongoUrl;
        } else {
            delete process.env.MONGO_URL;
        }
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    });

    it("returns 500 JSON when MONGO_URL is missing", async () => {
        const prev = process.env.MONGO_URL;
        delete process.env.MONGO_URL;

        const server = http.createServer((req, res) => handler(req, res));
        await new Promise((resolve) => server.listen(0, resolve));
        const { port } = server.address();

        try {
            const res = await fetch(`http://127.0.0.1:${port}/health`);
            assert.equal(res.status, 500);
            const body = await res.json();
            assert.equal(body.error, "MONGO_URL is not configured on the server");
        } finally {
            server.closeAllConnections?.();
            await new Promise((resolve) => server.close(resolve));
            if (prev !== undefined) process.env.MONGO_URL = prev;
        }
    });

    it("connects via cached MongoDB helper and handles requests across warm invocations", async () => {
        process.env.MONGO_URL = originalMongoUrl || "mongodb://localhost:27017/short-url";

        const server = http.createServer((req, res) => handler(req, res));
        await new Promise((resolve) => server.listen(0, resolve));
        const { port } = server.address();

        try {
            const r1 = await fetch(`http://127.0.0.1:${port}/health`);
            assert.equal(r1.status, 200);
            assert.deepEqual(await r1.json(), { status: "ok" });

            // Second warm request reuses the active connection
            const r2 = await fetch(`http://127.0.0.1:${port}/health`);
            assert.equal(r2.status, 200);
            assert.equal(mongoose.connection.readyState, 1);
        } finally {
            server.closeAllConnections?.();
            await new Promise((resolve) => server.close(resolve));
        }
    });
});
