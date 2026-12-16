import { Router, json } from "express";
import { AppError } from "../errors.js";
import { createRequireFirebaseAuth } from "../middleware/auth.js";

// Explicit allowlist: the browser cannot choose an arbitrary upstream URL or path.
const ROUTES = [
    ["GET", /^\/health$/],
    ["POST", /^\/analyze$/],
    ["GET", /^\/satellite\/nyungwe\/map$/],
    ["POST", /^\/carbon-market\/references$/],
    ["GET", /^\/carbon-market\/references$/],
    ["POST", /^\/carbon-market\/valuation$/],
    ["POST", /^\/carbon-projects$/],
    ["GET", /^\/carbon-projects\/[A-Za-z0-9_-]+$/],
    ["POST", /^\/carbon-projects\/[A-Za-z0-9_-]+\/(stage|updates)$/],
    ["GET", /^\/carbon-projects\/[A-Za-z0-9_-]+\/history$/],
    ["POST", /^\/biodiversity\/species$/],
    ["GET", /^\/biodiversity\/species$/],
    ["POST", /^\/biodiversity\/observations$/],
    ["POST", /^\/biodiversity\/observations\/search$/],
    ["GET", /^\/biodiversity\/observations\/[A-Za-z0-9_-]+$/],
    ["POST", /^\/forest\/analyze$/],
    ["POST", /^\/environmental-risk\/assess$/],
    ["POST", /^\/conservation\/projects$/],
    ["GET", /^\/conservation\/projects\/[A-Za-z0-9_-]+$/],
    ["POST", /^\/conservation\/projects\/[A-Za-z0-9_-]+\/tasks$/],
    ["POST", /^\/conservation\/tasks\/[A-Za-z0-9_-]+\/complete$/],
    ["POST", /^\/conservation\/projects\/[A-Za-z0-9_-]+\/progress$/],
    ["GET", /^\/conservation\/projects\/[A-Za-z0-9_-]+\/(summary|report)$/]
];

export function createDiveRouter({ config, verifyIdToken } = {}) {
    const router = Router();
    const requireFirebaseAuth = createRequireFirebaseAuth(verifyIdToken);

    router.use(requireFirebaseAuth);
    router.use(json({ limit: config.requestBodyLimitBytes }));

    router.use(async (req, res, next) => {
        const path = req.path;
        if (!ROUTES.some(([method, pattern]) => method === req.method && pattern.test(path))) {
            return next(new AppError(404, "DIVE_ROUTE_NOT_FOUND", "DIVE endpoint not found."));
        }
        if (!config.diveApiBaseUrl || !config.diveApiKey) {
            return next(new AppError(503, "DIVE_NOT_CONFIGURED", "DIVE service is not configured."));
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), config.diveTimeoutMs);
        try {
            const upstream = await fetch(new URL(path, config.diveApiBaseUrl), {
                method: req.method,
                headers: {
                    "X-API-Key": config.diveApiKey,
                    ...(req.method !== "GET" ? { "Content-Type": "application/json" } : {})
                },
                ...(req.method !== "GET" ? { body: JSON.stringify(req.body ?? {}) } : {}),
                signal: controller.signal
            });

            const contentType = upstream.headers.get("content-type") || "application/json";
            const declaredLength = Number(upstream.headers.get("content-length") || 0);
            const maxResponseBytes = contentType.includes("image/")
                ? 10 * 1024 * 1024
                : 2 * 1024 * 1024;
            if (declaredLength > maxResponseBytes) {
                throw new AppError(502, "DIVE_RESPONSE_TOO_LARGE", "DIVE returned an oversized response.");
            }
            if (contentType.includes("image/")) {
                const bytes = Buffer.from(await upstream.arrayBuffer());
                if (bytes.length > maxResponseBytes) {
                    throw new AppError(502, "DIVE_RESPONSE_TOO_LARGE", "DIVE returned an oversized response.");
                }
                res.setHeader("Cache-Control", "no-store");
                res.status(upstream.status).type(contentType).send(bytes);
                return;
            }

            const text = await upstream.text();
            if (Buffer.byteLength(text, "utf8") > maxResponseBytes) {
                throw new AppError(502, "DIVE_RESPONSE_TOO_LARGE", "DIVE returned an oversized response.");
            }
            let data;
            try {
                data = text ? JSON.parse(text) : {};
            } catch {
                throw new AppError(502, "DIVE_INVALID_RESPONSE", "DIVE returned an invalid response.");
            }
            res.setHeader("Cache-Control", "no-store");
            res.status(upstream.status).json(data);
        } catch (error) {
            if (error instanceof AppError) return next(error);
            const timedOut = error?.name === "AbortError";
            return next(new AppError(
                timedOut ? 504 : 502,
                timedOut ? "DIVE_TIMEOUT" : "DIVE_UNAVAILABLE",
                timedOut ? "DIVE service timed out." : "DIVE service is temporarily unavailable."
            ));
        } finally {
            clearTimeout(timeout);
        }
    });

    return router;
}
