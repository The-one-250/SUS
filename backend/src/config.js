import { AI_CAPABILITIES } from "./authorization/capabilities.js";

function parseFrontendOrigins(value, nodeEnv) {
    const entries = value.split(",").map((origin) => origin.trim()).filter(Boolean);
    if (entries.length === 0) {
        throw new Error("FRONTEND_ORIGINS must contain at least one exact origin.");
    }

    const origins = entries.map((entry) => {
        if (entry === "*") {
            throw new Error("Wildcard CORS origins are not allowed.");
        }

        let url;
        try {
            url = new URL(entry);
        } catch {
            throw new Error(`Invalid frontend origin: ${entry}`);
        }

        if (!["http:", "https:"].includes(url.protocol) ||
            url.origin !== entry ||
            url.pathname !== "/" ||
            url.search ||
            url.hash) {
            throw new Error(`FRONTEND_ORIGINS entries must be exact origins: ${entry}`);
        }

        const isLocalHost = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
        if (url.protocol === "http:" && !isLocalHost) {
            throw new Error(`Non-local frontend origins must use HTTPS: ${entry}`);
        }
        if (nodeEnv === "production" && url.protocol !== "https:") {
            throw new Error("Production frontend origins must use HTTPS.");
        }

        return url.origin;
    });

    return [...new Set(origins)];
}

function readInteger(env, name, defaultValue, min, max) {
    const raw = env[name];
    if (raw === undefined || String(raw).trim() === "") return defaultValue;

    const value = Number(raw);
    if (!Number.isSafeInteger(value) || value < min || value > max) {
        throw new Error(`${name} must be an integer between ${min} and ${max}.`);
    }
    return value;
}

function readEnabledCapabilities(value) {
    const capabilities = String(value || "")
        .split(",")
        .map((capability) => capability.trim())
        .filter(Boolean);
    const unknown = capabilities.filter((capability) => !AI_CAPABILITIES.includes(capability));
    if (unknown.length) {
        throw new Error(`ENABLED_AI_CAPABILITIES contains unsupported values: ${unknown.join(", ")}.`);
    }
    return [...new Set(capabilities)];
}

function parseDiveBaseUrl(value, nodeEnv) {
    if (!value) return undefined;
    let url;
    try { url = new URL(value); } catch { throw new Error("DIVE_API_BASE_URL must be a valid URL."); }
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.username || url.password || url.search || url.hash ||
        !["http:", "https:"].includes(url.protocol) ||
        (url.protocol === "http:" && (!local || nodeEnv === "production"))) {
        throw new Error("DIVE_API_BASE_URL must use HTTPS (HTTP is allowed only for local development).");
    }
    return url.toString().replace(/\/$/, "");
}

export function loadConfig(env = process.env) {
    const nodeEnv = env.NODE_ENV || "development";
    const port = Number(env.PORT || 8080);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("PORT must be an integer between 1 and 65535.");
    }

    const diveApiBaseUrl = parseDiveBaseUrl(env.DIVE_API_BASE_URL?.trim(), nodeEnv);
    const diveApiKey = env.DIVE_API_KEY?.trim() || undefined;
    if (Boolean(diveApiBaseUrl) !== Boolean(diveApiKey)) {
        throw new Error("DIVE_API_BASE_URL and DIVE_API_KEY must be configured together.");
    }

    const geminiModel = env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
    if (!/^[A-Za-z0-9._-]+$/.test(geminiModel)) {
        throw new Error("GEMINI_MODEL contains unsupported characters.");
    }

    return Object.freeze({
        nodeEnv,
        port,
        frontendOrigins: parseFrontendOrigins(env.FRONTEND_ORIGINS || "", nodeEnv),
        firebaseProjectId: env.FIREBASE_PROJECT_ID?.trim() || undefined,
        geminiApiKey: env.GEMINI_API_KEY?.trim() || undefined,
        geminiModel,
        geminiTimeoutMs: readInteger(env, "GEMINI_TIMEOUT_MS", 90_000, 5_000, 180_000),
        diveApiBaseUrl,
        diveApiKey,
        diveTimeoutMs: readInteger(env, "DIVE_API_TIMEOUT_MS", 20_000, 1_000, 120_000),
        enabledAiCapabilities: readEnabledCapabilities(env.ENABLED_AI_CAPABILITIES),
        assistantRateLimitWindowMs: readInteger(
            env, "ASSISTANT_RATE_LIMIT_WINDOW_MS", 60_000, 1_000, 86_400_000
        ),
        assistantRateLimitMax: readInteger(env, "ASSISTANT_RATE_LIMIT_MAX", 20, 1, 10_000),
        requestBodyLimitBytes: readInteger(
            env, "REQUEST_BODY_LIMIT_BYTES", 512 * 1024, 1_024, 2 * 1024 * 1024
        ),
        assistantMaxFileSizeBytes: readInteger(
            env, "ASSISTANT_MAX_FILE_SIZE_BYTES", 5 * 1024 * 1024, 1_024, 10 * 1024 * 1024
        ),
        assistantUploadConcurrency: readInteger(
            env, "ASSISTANT_UPLOAD_CONCURRENCY", 2, 1, 4
        ),
        trialDays: readInteger(env, "PREMIUM_TRIAL_DAYS", 90, 1, 365),
        trialExpiryWarningHours: readInteger(
            env, "TRIAL_EXPIRY_WARNING_HOURS", 336, 24, 8760
        ),
        taskSchedulerPollMs: readInteger(
            env, "TASK_SCHEDULER_POLL_MS", 30_000, 5_000, 86_400_000
        ),
        taskRetryLimit: readInteger(env, "TASK_RETRY_LIMIT", 3, 0, 10),
        taskRetryBackoffMs: readInteger(
            env, "TASK_RETRY_BACKOFF_MS", 60_000, 1_000, 86_400_000
        ),
        taskStaleRunningMs: readInteger(
            env, "TASK_STALE_RUNNING_MS", 900_000, 60_000, 86_400_000
        ),
        assistantTaskTimeoutMs: readInteger(
            env, "ASSISTANT_TASK_TIMEOUT_MS", 90_000, 5_000, 180_000
        ),
        taskSchedulerSecret: env.TASK_SCHEDULER_SECRET?.trim() || undefined,
        planEntitlements: Object.freeze({
            free: Object.freeze({
                dailyAssistantRequests: readInteger(env, "FREE_DAILY_ASSISTANT_REQUESTS", 20, 1, 100_000),
                maxActiveTasks: readInteger(env, "FREE_MAX_ACTIVE_TASKS", 3, 0, 10_000)
            }),
            plus: Object.freeze({
                dailyAssistantRequests: readInteger(env, "PLUS_DAILY_ASSISTANT_REQUESTS", 100, 1, 100_000),
                maxActiveTasks: readInteger(env, "PLUS_MAX_ACTIVE_TASKS", 20, 0, 10_000)
            }),
            premium: Object.freeze({
                dailyAssistantRequests: readInteger(env, "PREMIUM_DAILY_ASSISTANT_REQUESTS", 1_000, 1, 100_000),
                maxActiveTasks: readInteger(env, "PREMIUM_MAX_ACTIVE_TASKS", 100, 0, 10_000)
            }),
            education: Object.freeze({
                dailyAssistantRequests: readInteger(env, "EDUCATION_DAILY_ASSISTANT_REQUESTS", 500, 1, 100_000),
                maxActiveTasks: readInteger(env, "EDUCATION_MAX_ACTIVE_TASKS", 50, 0, 10_000)
            })
        })
    });
}

