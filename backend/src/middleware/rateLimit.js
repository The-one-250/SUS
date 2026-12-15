import { rateLimit } from "express-rate-limit";
import { AppError } from "../errors.js";

export function createAssistantRateLimiter(config) {
    return rateLimit({
        windowMs: config.assistantRateLimitWindowMs,
        limit: config.assistantRateLimitMax,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        keyGenerator: (req) => req.auth.uid,
        handler(_req, _res, next) {
            next(new AppError(
                429,
                "RATE_LIMITED",
                "Assistant request limit reached. Try again later."
            ));
        }
    });
}
