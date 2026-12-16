import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";
import { AppError } from "../src/errors.js";

const config = {
    nodeEnv: "test",
    port: 8080,
    frontendOrigins: ["https://dive.example"],
    assistantRateLimitWindowMs: 60_000,
    assistantRateLimitMax: 20,
    requestBodyLimitBytes: 512 * 1024,
    assistantMaxFileSizeBytes: 5 * 1024 * 1024,
    assistantUploadConcurrency: 2
};

const assistantProvider = {
    isConfigured: () => true,
    async classifyIntent({ message }) {
        if (/\b(research|current|sources?)\b/i.test(message)) return "research";
        if (/\b(code|coding|program|debug)\b/i.test(message)) return "coding";
        if (/\b(solar energy|sustainability)\b/i.test(message)) return "sustainability";
        return "chat";
    },
    async *stream({ useGoogleSearch }) {
        yield { type: "text", text: "A useful response." };
        yield {
            type: "sources",
            sources: useGoogleSearch
                ? [{ title: "Verified source", url: "https://example.test/source" }]
                : []
        };
    }
};

async function verifyIdToken(token) {
    if (token !== "test-firebase-token") {
        throw new Error("Invalid token.");
    }
    return {
        uid: "verified-user-123",
        email: "user@example.test",
        email_verified: true
    };
}

const app = createApp({ config, verifyIdToken });
const enabledCapabilityApp = createApp({
    config,
    verifyIdToken,
    assistantProvider,
    authorizeCapability: async () => {}
});
const validAssistantRequest = {
    schemaVersion: 1,
    requestId: "request-test-1",
    conversationId: "conversation-test-1",
    message: "Help me understand solar energy.",
    capability: "auto",
    source: "chat",
    locale: "en",
    permissions: { internet: true }
};

test("health endpoint responds without Firebase credentials", async () => {
    const response = await request(app)
        .get("/healthz")
        .set("Origin", "https://dive.example")
        .expect(200);

    assert.deepEqual(response.body, { status: "ok" });
    assert.equal(response.headers["access-control-allow-origin"], "https://dive.example");
    assert.ok(response.headers["x-request-id"]);
});

test("CORS does not allow an unconfigured origin", async () => {
    await request(app)
        .get("/healthz")
        .set("Origin", "https://untrusted.example")
        .expect(403);
});

test("CORS preflight permits the bearer authorization header only for the configured origin", async () => {
    const response = await request(app)
        .options("/api/assistant")
        .set("Origin", "https://dive.example")
        .set("Access-Control-Request-Method", "POST")
        .set("Access-Control-Request-Headers", "authorization,content-type")
        .expect(204);

    assert.equal(response.headers["access-control-allow-origin"], "https://dive.example");
    assert.match(response.headers["access-control-allow-headers"], /Authorization/i);
});

test("assistant endpoint rejects requests without a bearer token", async () => {
    const response = await request(app)
        .post("/api/assistant")
        .send(validAssistantRequest)
        .expect(401);

    assert.equal(response.body.error.code, "UNAUTHENTICATED");
});

test("account and task endpoints reject requests without Firebase identity", async () => {
    await request(app).get("/api/account").expect(401);
    await request(app).get("/api/account/notifications").expect(401);
    await request(app).get("/api/tasks").expect(401);
    await request(app).post("/api/tasks").send({
        title: "Test task",
        description: "Run a test",
        kind: "assistant",
        schedule: { type: "immediate" }
    }).expect(401);
});

test("profile account and task endpoints are registered at their frontend paths", async () => {
    const routeApp = createApp({
        config,
        verifyIdToken,
        assistantProvider,
        entitlementService: {
            reconcileTrialNotifications: async () => [],
            reconcileAccount: async () => ({
                plan: "premium",
                status: "trialing",
                remainingDays: 90,
                trialUsed: true,
                entitlements: {
                    dailyAssistantRequests: 1000,
                    maxActiveTasks: 100
                },
                usage: {
                    dailyAssistantRequests: 0,
                    activeTasks: 0
                }
            }),
            listNotifications: async () => []
        },
        taskService: {
            listTasks: async () => [],
            createTask: async ({ input }) => ({
                id: "task-test-1",
                status: "pending",
                ...input
            })
        }
    });

    const accountResponse = await request(routeApp)
        .get("/api/account")
        .set("Authorization", "Bearer test-firebase-token")
        .expect(200);
    assert.equal(accountResponse.body.account.plan, "premium");

    const notificationsResponse = await request(routeApp)
        .get("/api/account/notifications")
        .set("Authorization", "Bearer test-firebase-token")
        .expect(200);
    assert.deepEqual(notificationsResponse.body.notifications, []);

    const tasksResponse = await request(routeApp)
        .get("/api/tasks")
        .set("Authorization", "Bearer test-firebase-token")
        .expect(200);
    assert.deepEqual(tasksResponse.body.tasks, []);

    const createResponse = await request(routeApp)
        .post("/api/tasks")
        .set("Authorization", "Bearer test-firebase-token")
        .send({
            title: "Test task",
            description: "Run a test",
            kind: "assistant",
            schedule: { type: "immediate" }
        })
        .expect(201);
    assert.equal(createResponse.body.task.id, "task-test-1");
});

test("assistant endpoint rejects an invalid Firebase ID token", async () => {
    const response = await request(app)
        .post("/api/assistant")
        .set("Authorization", "Bearer invalid-token")
        .send(validAssistantRequest)
        .expect(401);

    assert.equal(response.body.error.code, "UNAUTHENTICATED");
});

test("client permission preferences cannot enable a capability", async () => {
    const response = await request(app)
        .post("/api/assistant")
        .set("Authorization", "Bearer test-firebase-token")
        .send(validAssistantRequest)
        .expect(403);

    assert.equal(response.body.error.code, "CAPABILITY_DISABLED");
});

test("authorized Firebase identity receives a streamed assistant response", async () => {
    const response = await request(enabledCapabilityApp)
        .post("/api/assistant")
        .set("Authorization", "Bearer test-firebase-token")
        .send(validAssistantRequest)
        .expect(200);

    const events = response.text.trim().split("\n").map((line) => JSON.parse(line));
    assert.ok(events.some((event) => event.type === "delta"));
    assert.ok(events.some((event) => event.type === "result"));
    assert.equal(events.at(-1).requestId, "request-test-1");
});

test("assistant request rejects user-supplied identity and role fields", async () => {
    const response = await request(app)
        .post("/api/assistant")
        .set("Authorization", "Bearer test-firebase-token")
        .send({
            ...validAssistantRequest,
            userId: "someone-else",
            role: "admin"
        })
        .expect(400);

    assert.equal(response.body.error.code, "INVALID_REQUEST");
});

test("multipart request envelope is validated without persisting its file", async () => {
    const response = await request(enabledCapabilityApp)
        .post("/api/assistant")
        .set("Authorization", "Bearer test-firebase-token")
        .field("request", JSON.stringify(validAssistantRequest))
        .attach("files", Buffer.from("sample"), {
            filename: "sample.txt",
            contentType: "text/plain"
        })
        .expect(200);

    const events = response.text.trim().split("\n").map((line) => JSON.parse(line));
    assert.ok(events.some((event) => event.type === "result"));
});

test("camera snapshots are denied without backend consent despite client permission claims", async () => {
    const authorizationAttempts = [];
    const cameraApp = createApp({
        config,
        verifyIdToken,
        assistantProvider,
        authorizeCapability: async (requirement) => {
            authorizationAttempts.push(requirement);
            if (requirement.capability === "vision" &&
                requirement.consentCapability === "camera") {
                throw new AppError(
                    403,
                    "USER_CONSENT_REQUIRED",
                    "User consent is required for this capability."
                );
            }
        }
    });

    const response = await request(cameraApp)
        .post("/api/assistant")
        .set("Authorization", "Bearer test-firebase-token")
        .field("request", JSON.stringify({
            ...validAssistantRequest,
            message: "Analyze this live camera snapshot.",
            source: "camera",
            permissions: { camera: true, files: false }
        }))
        .attach("files", Buffer.from("camera frame"), {
            filename: "frame.jpg",
            contentType: "image/jpeg"
        })
        .expect(403);

    assert.equal(response.body.error.code, "USER_CONSENT_REQUIRED");
    assert.ok(authorizationAttempts.some(({ capability, consentCapability }) =>
        capability === "vision" && consentCapability === "camera"
    ));
});

test("CSV requests return computed, interactive chart data from the uploaded values", async () => {
    const response = await request(enabledCapabilityApp)
        .post("/api/assistant")
        .set("Authorization", "Bearer test-firebase-token")
        .field("request", JSON.stringify({
            ...validAssistantRequest,
            message: "Analyze this energy dataset."
        }))
        .attach("files", Buffer.from("year,share\n2022,12\n2023,15\n"), {
            filename: "energy.csv",
            contentType: "text/csv"
        })
        .expect(200);

    const events = response.text.trim().split("\n").map((line) => JSON.parse(line));
    const result = events.find((event) => event.type === "result").result;
    assert.deepEqual(result.chart, {
        title: "share by year",
        labels: ["2022", "2023"],
        values: [12, 15]
    });
    assert.ok(result.findings.some((finding) => finding.includes("mean 13.5")));
});

test("the server derives research intent and ignores client capability and permission hints", async () => {
    const authorized = [];
    const intentApp = createApp({
        config,
        verifyIdToken,
        assistantProvider,
        authorizeCapability: async (authorization) => authorized.push(authorization)
    });

    const response = await request(intentApp)
        .post("/api/assistant")
        .set("Authorization", "Bearer test-firebase-token")
        .send({
            ...validAssistantRequest,
            message: "Find current research about rooftop solar.",
            capability: "chat",
            permissions: { internet: false }
        })
        .expect(200);

    assert.ok(authorized.some(({ capability }) => capability === "research"));
    const events = response.text.trim().split("\n").map((line) => JSON.parse(line));
    assert.ok(events.some((event) =>
        event.type === "result" && event.workspace === "research" &&
        event.result.sources[0].url === "https://example.test/source"
    ));
});

test("coding responses expose code blocks in the editable code workspace", async () => {
    const codingProvider = {
        isConfigured: () => true,
        classifyIntent: async () => "coding",
        async *stream() {
            yield {
                type: "text",
                text: "Example:\n```js\nconsole.log('DIVE');\n```"
            };
            yield { type: "sources", sources: [] };
        }
    };
    const codingApp = createApp({
        config,
        verifyIdToken,
        assistantProvider: codingProvider,
        authorizeCapability: async () => {}
    });

    const response = await request(codingApp)
        .post("/api/assistant")
        .set("Authorization", "Bearer test-firebase-token")
        .send({ ...validAssistantRequest, message: "Write code to greet the user." })
        .expect(200);
    const events = response.text.trim().split("\n").map((line) => JSON.parse(line));
    const result = events.find((event) => event.type === "result").result;

    assert.equal(result.code, "console.log('DIVE');");
    assert.equal(result.codeTitle, "js code");
});

test("assistant rate limit is keyed by verified Firebase UID", async () => {
    const limitedApp = createApp({
        config: { ...config, assistantRateLimitMax: 1 },
        assistantProvider,
        verifyIdToken: async (token) => {
            if (token === "first-token" || token === "second-token") {
                return { uid: "same-verified-user" };
            }
            if (token === "other-user-token") return { uid: "different-verified-user" };
            throw new Error("Invalid token.");
        },
        authorizeCapability: async () => {}
    });

    await request(limitedApp)
        .post("/api/assistant")
        .set("Authorization", "Bearer first-token")
        .send(validAssistantRequest)
        .expect(200);

    const limitedResponse = await request(limitedApp)
        .post("/api/assistant")
        .set("Authorization", "Bearer second-token")
        .send(validAssistantRequest)
        .expect(429);
    assert.equal(limitedResponse.body.error.code, "RATE_LIMITED");
    assert.ok(limitedResponse.body.requestId);

    await request(limitedApp)
        .post("/api/assistant")
        .set("Authorization", "Bearer other-user-token")
        .send(validAssistantRequest)
        .expect(200);
});

test("assistant endpoint explains missing server-side AI configuration", async () => {
    const unconfiguredApp = createApp({
        config,
        verifyIdToken,
        authorizeCapability: async () => {}
    });

    const response = await request(unconfiguredApp)
        .post("/api/assistant")
        .set("Authorization", "Bearer test-firebase-token")
        .send(validAssistantRequest)
        .expect(503);

    assert.equal(response.body.error.code, "AI_SERVICE_NOT_CONFIGURED");
});

test("request body parsing happens after authentication", async () => {
    const response = await request(app)
        .post("/api/assistant")
        .set("Content-Type", "application/json")
        .send("{malformed")
        .expect(401);

    assert.equal(response.body.error.code, "UNAUTHENTICATED");
});

test("configured multipart file-size limit returns a structured 413", async () => {
    const limitedUploadApp = createApp({
        config: { ...config, assistantMaxFileSizeBytes: 1_024 },
        verifyIdToken,
        authorizeCapability: async () => {}
    });

    const response = await request(limitedUploadApp)
        .post("/api/assistant")
        .set("Authorization", "Bearer test-firebase-token")
        .field("request", JSON.stringify(validAssistantRequest))
        .attach("files", Buffer.alloc(1_025), {
            filename: "large.txt",
            contentType: "text/plain"
        })
        .expect(413);

    assert.equal(response.body.error.code, "FILE_TOO_LARGE");
    assert.ok(response.body.requestId);
});
