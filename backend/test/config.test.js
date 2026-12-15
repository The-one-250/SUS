import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/config.js";

test("backend resource limits have bounded defaults", () => {
    const config = loadConfig({ FRONTEND_ORIGINS: "https://dive.example" });

    assert.deepEqual(config.enabledAiCapabilities, []);
    assert.equal(config.geminiModel, "gemini-3.5-flash-lite");
    assert.equal(config.lovableApiKey, undefined);
    assert.equal(config.assistantRateLimitWindowMs, 60_000);
    assert.equal(config.assistantRateLimitMax, 20);
    assert.equal(config.requestBodyLimitBytes, 512 * 1024);
    assert.equal(config.assistantMaxFileSizeBytes, 5 * 1024 * 1024);
    assert.equal(config.assistantUploadConcurrency, 2);
});

test("Voxa provider credentials are read from the backend environment", () => {
    const config = loadConfig({
        FRONTEND_ORIGINS: "https://dive.example",
        LOVABLE_API_KEY: "server-only-key"
    });

    assert.equal(config.lovableApiKey, "server-only-key");
});

test("server capability policy accepts only known, explicit capabilities", () => {
    const config = loadConfig({
        FRONTEND_ORIGINS: "https://dive.example",
        ENABLED_AI_CAPABILITIES: "chat,research,chat"
    });
    assert.deepEqual(config.enabledAiCapabilities, ["chat", "research"]);

    assert.throws(() => loadConfig({
        FRONTEND_ORIGINS: "https://dive.example",
        ENABLED_AI_CAPABILITIES: "admin"
    }), /ENABLED_AI_CAPABILITIES/);
});

test("invalid resource limits are rejected during startup configuration", () => {
    assert.throws(() => loadConfig({
        FRONTEND_ORIGINS: "https://dive.example",
        ASSISTANT_RATE_LIMIT_MAX: "0"
    }), /ASSISTANT_RATE_LIMIT_MAX/);

    assert.throws(() => loadConfig({
        FRONTEND_ORIGINS: "https://dive.example",
        ASSISTANT_MAX_FILE_SIZE_BYTES: String(20 * 1024 * 1024)
    }), /ASSISTANT_MAX_FILE_SIZE_BYTES/);
});

test("assistant rate limits can be configured from environment values", () => {
    const config = loadConfig({
        FRONTEND_ORIGINS: "https://dive.example",
        ASSISTANT_RATE_LIMIT_WINDOW_MS: "120000",
        ASSISTANT_RATE_LIMIT_MAX: "5"
    });

    assert.equal(config.assistantRateLimitWindowMs, 120_000);
    assert.equal(config.assistantRateLimitMax, 5);
});
