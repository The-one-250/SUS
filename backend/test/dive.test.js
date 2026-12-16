import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";

const config = {
    nodeEnv: "test",
    port: 8080,
    frontendOrigins: ["https://sus.example"],
    requestBodyLimitBytes: 512 * 1024,
    diveApiBaseUrl: "https://dive-api.example",
    diveApiKey: "server-only-test-key",
    diveTimeoutMs: 2_000
};

async function verifyIdToken(token) {
    if (token !== "valid-token") throw new Error("Invalid token");
    return { uid: "test-user" };
}

test("DIVE routes require a verified Firebase bearer token", async () => {
    const app = createApp({ config, verifyIdToken });
    await request(app).get("/api/dive/health").expect(401);
});

test("DIVE route rejects unlisted paths without contacting upstream", async () => {
    const originalFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = async () => { calls += 1; throw new Error("unexpected"); };
    try {
        const app = createApp({ config, verifyIdToken });
        const response = await request(app)
            .get("/api/dive/admin")
            .set("Authorization", "Bearer valid-token")
            .expect(404);
        assert.equal(response.body.error.code, "DIVE_ROUTE_NOT_FOUND");
        assert.equal(calls, 0);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("DIVE proxy adds its server-side key and returns upstream JSON", async () => {
    const originalFetch = globalThis.fetch;
    let observed;
    globalThis.fetch = async (url, options) => {
        observed = { url: String(url), options };
        return new Response(JSON.stringify({ status: "ok", component: "health" }), {
            status: 200,
            headers: { "content-type": "application/json" }
        });
    };
    try {
        const app = createApp({ config, verifyIdToken });
        const response = await request(app)
            .get("/api/dive/health")
            .set("Authorization", "Bearer valid-token")
            .expect(200);
        assert.deepEqual(response.body, { status: "ok", component: "health" });
        assert.equal(observed.url, "https://dive-api.example/health");
        assert.equal(observed.options.headers["X-API-Key"], "server-only-test-key");
        assert.equal(observed.options.headers.Authorization, undefined);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("DIVE proxy forwards validated JSON payloads", async () => {
    const originalFetch = globalThis.fetch;
    let observed;
    globalThis.fetch = async (url, options) => {
        observed = { url: String(url), options };
        return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "content-type": "application/json" }
        });
    };
    try {
        const app = createApp({ config, verifyIdToken });
        await request(app)
            .post("/api/dive/forest/analyze")
            .set("Authorization", "Bearer valid-token")
            .send({ previous_ndvi: [[0.2]], current_ndvi: [[0.6]], location: "Rwanda" })
            .expect(200);
        assert.equal(observed.url, "https://dive-api.example/forest/analyze");
        assert.deepEqual(JSON.parse(observed.options.body), {
            previous_ndvi: [[0.2]], current_ndvi: [[0.6]], location: "Rwanda"
        });
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("DIVE proxy reports a safe unavailable response when not configured", async () => {
    const app = createApp({
        config: { ...config, diveApiBaseUrl: undefined, diveApiKey: undefined },
        verifyIdToken
    });
    const response = await request(app)
        .get("/api/dive/health")
        .set("Authorization", "Bearer valid-token")
        .expect(503);
    assert.equal(response.body.error.code, "DIVE_NOT_CONFIGURED");
});
