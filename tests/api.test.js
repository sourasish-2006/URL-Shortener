const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { app } = require("../index");
const { connectToMongoDB } = require("../connect");
const UrlModel = require("../models/url");
const Click = require("../models/click");

describe("URL Shortener API integration tests", () => {
    let server;
    let baseUrl;
    const createdIds = [];

    before(async () => {
        const mongoUrl = process.env.MONGO_URL || "mongodb://localhost:27017/short-url";
        await connectToMongoDB(mongoUrl);
        await new Promise((resolve) => {
            server = app.listen(0, () => {
                const { port } = server.address();
                baseUrl = `http://127.0.0.1:${port}`;
                resolve();
            });
        });
    });

    after(async () => {
        if (createdIds.length > 0) {
            await Click.deleteMany({ shortId: { $in: createdIds } });
            await UrlModel.deleteMany({ shortId: { $in: createdIds } });
        }
        if (server) {
            server.closeAllConnections?.();
            await new Promise((resolve) => server.close(resolve));
        }
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    });

    it("serves /health, /favicon.ico, and /url metadata", async () => {
        const healthRes = await fetch(`${baseUrl}/health`);
        assert.equal(healthRes.status, 200);
        assert.deepEqual(await healthRes.json(), { status: "ok" });

        const faviconRes = await fetch(`${baseUrl}/favicon.ico`);
        assert.equal(faviconRes.status, 204);

        const homeRes = await fetch(`${baseUrl}/url`);
        assert.equal(homeRes.status, 200);
        const homeBody = await homeRes.json();
        assert.ok(homeBody.endpoints.create);
        assert.ok(homeBody.endpoints.analytics);
        assert.ok(homeBody.endpoints.list);
        assert.ok(homeBody.endpoints.delete);
    });

    it("applies Helmet security headers and serves external frontend script", async () => {
        const pageRes = await fetch(`${baseUrl}/`);
        assert.equal(pageRes.status, 200);
        assert.equal(pageRes.headers.get("x-content-type-options"), "nosniff");
        const csp = pageRes.headers.get("content-security-policy") || "";
        assert.ok(csp.includes("script-src 'self'"));

        const html = await pageRes.text();
        assert.ok(html.includes('<script src="/app.js"></script>'));

        const jsRes = await fetch(`${baseUrl}/app.js`);
        assert.equal(jsRes.status, 200);
    });

    it("rejects malformed JSON and invalid URLs", async () => {
        const badJsonRes = await fetch(`${baseUrl}/url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{bad json}",
        });
        assert.equal(badJsonRes.status, 400);

        const emptyRes = await fetch(`${baseUrl}/url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
        });
        assert.equal(emptyRes.status, 400);

        const invalidRes = await fetch(`${baseUrl}/url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: "not-a-url" }),
        });
        assert.equal(invalidRes.status, 400);

        const xssRes = await fetch(`${baseUrl}/url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: "javascript:alert(1)" }),
        });
        assert.equal(xssRes.status, 400);
    });

    it("creates a random 7-char Base62 short URL", async () => {
        const res = await fetch(`${baseUrl}/url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: "  https://example.com  " }),
        });
        assert.equal(res.status, 201);
        const body = await res.json();
        assert.match(body.id, /^[0-9a-zA-Z]{7}$/);
        assert.equal(body.expiresAt, null);
        createdIds.push(body.id);
    });

    it("validates custom aliases and expiration options", async () => {
        const alias = `test-alias-${Date.now()}`;
        createdIds.push(alias);

        const createRes = await fetch(`${baseUrl}/url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                url: "https://example.org",
                customAlias: alias,
                expiresInDays: 7,
            }),
        });
        assert.equal(createRes.status, 201);
        const createBody = await createRes.json();
        assert.equal(createBody.id, alias);
        assert.ok(createBody.expiresAt);

        const dupRes = await fetch(`${baseUrl}/url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: "https://example.org", customAlias: alias }),
        });
        assert.equal(dupRes.status, 409);

        const reservedRes = await fetch(`${baseUrl}/url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: "https://example.org", customAlias: "health" }),
        });
        assert.equal(reservedRes.status, 400);

        const badAliasRes = await fetch(`${baseUrl}/url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: "https://example.org", customAlias: "a!" }),
        });
        assert.equal(badAliasRes.status, 400);

        const badExpiryRes = await fetch(`${baseUrl}/url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: "https://example.org", expiresInDays: 0 }),
        });
        assert.equal(badExpiryRes.status, 400);
    });

    it("redirects, increments clickCount, records Click events, lists, and deletes cleanly", async () => {
        const alias = `test-flow-${Date.now()}`;
        createdIds.push(alias);

        const createRes = await fetch(`${baseUrl}/url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: "https://example.net", customAlias: alias }),
        });
        assert.equal(createRes.status, 201);

        const oversized = "a".repeat(700);
        const r1 = await fetch(`${baseUrl}/${alias}`, {
            redirect: "manual",
            headers: { "User-Agent": oversized, Referer: `https://ref.example/${oversized}` },
        });
        assert.equal(r1.status, 302);
        assert.equal(r1.headers.get("location"), "https://example.net");

        const r2 = await fetch(`${baseUrl}/${alias}`, { redirect: "manual" });
        assert.equal(r2.status, 302);

        const analyticsRes = await fetch(`${baseUrl}/url/analytics/${alias}`);
        assert.equal(analyticsRes.status, 200);
        const analytics = await analyticsRes.json();
        assert.equal(analytics.totalClicks, 2);
        assert.equal(analytics.recentClicks.length, 2);
        assert.ok(analytics.recentClicks.some((c) => c.userAgent && c.userAgent.length === 512));

        const listRes = await fetch(`${baseUrl}/url/all?page=1&limit=100`);
        assert.equal(listRes.status, 200);
        const list = await listRes.json();
        assert.equal(list.limit, 50); // capped server-side
        const listed = list.urls.find((u) => u.shortId === alias);
        assert.ok(listed);
        assert.equal(listed.clickCount, 2);

        const deleteRes = await fetch(`${baseUrl}/url/${alias}`, { method: "DELETE" });
        assert.equal(deleteRes.status, 200);
        const deleteBody = await deleteRes.json();
        assert.equal(deleteBody.deletedClicks, 2);

        const missingDeleteRes = await fetch(`${baseUrl}/url/${alias}`, { method: "DELETE" });
        assert.equal(missingDeleteRes.status, 404);

        const missingRedirectRes = await fetch(`${baseUrl}/${alias}`, { redirect: "manual" });
        assert.equal(missingRedirectRes.status, 404);
    });

    it("rejects expired links immediately without recording clicks", async () => {
        const expiredAlias = `test-expired-${Date.now()}`;
        createdIds.push(expiredAlias);

        await UrlModel.create({
            shortId: expiredAlias,
            redirectURL: "https://example.com",
            clickCount: 0,
            expiresAt: new Date(Date.now() - 60_000),
        });

        const res = await fetch(`${baseUrl}/${expiredAlias}`, { redirect: "manual" });
        assert.equal(res.status, 404);
        assert.equal(await Click.countDocuments({ shortId: expiredAlias }), 0);
    });

    it("rate-limits POST /url after 20 requests per minute", async () => {
        let saw429 = false;
        for (let i = 0; i < 25; i++) {
            const res = await fetch(`${baseUrl}/url`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ url: "not-a-url" }),
            });
            if (res.status === 429) {
                saw429 = true;
                break;
            }
        }
        assert.equal(saw429, true);
    });
});
