import { randomUUID } from "node:crypto";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { AppError, errorHandler, notFoundHandler } from "./errors.js";
import { createAssistantRouter } from "./routes/assistant.js";
import { createDiveRouter } from "./routes/dive.js";
import { createAccountRouter } from "./routes/account.js";
import { createTaskRouter } from "./routes/tasks.js";

export function createApp({
    config,
    verifyIdToken,
    authorizeCapability,
    assistantProvider,
    entitlementService,
    taskService
} = {}) {
    if (!config || !Array.isArray(config.frontendOrigins)) {
        throw new Error("Application configuration with frontendOrigins is required.");
    }

    const app = express();
    app.disable("x-powered-by");
    app.set("trust proxy", false);
    app.use((req, res, next) => {
        req.id = randomUUID();
        res.setHeader("X-Request-Id", req.id);
        next();
    });
    app.use(helmet());
    app.use(cors({
        origin(origin, callback) {
            if (!origin) return callback(null, false);
            if (config.frontendOrigins.includes(origin)) return callback(null, true);
            return callback(new AppError(403, "ORIGIN_NOT_ALLOWED", "Origin is not allowed."));
        },
        methods: ["GET", "POST", "PATCH", "OPTIONS"],
        allowedHeaders: ["Authorization", "Content-Type"],
        credentials: false,
        maxAge: 600,
        optionsSuccessStatus: 204
    }));
    app.get("/healthz", (_req, res) => {
        res.status(200).json({ status: "ok" });
    });
    app.use("/api/assistant", createAssistantRouter({
        config,
        verifyIdToken,
        authorizeCapability,
        assistantProvider,
        entitlementService
    }));
    app.use("/api/dive", createDiveRouter({ config, verifyIdToken }));
    app.use("/api/account", createAccountRouter({
        config,
        verifyIdToken,
        entitlementService
    }));
    app.use("/api/tasks", createTaskRouter({
        config,
        verifyIdToken,
        taskService
    }));
    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}
