import { Router } from "express";
import { AppError } from "../errors.js";
import { createRequireFirebaseAuth } from "../middleware/auth.js";
import { createAssistantRateLimiter } from "../middleware/rateLimit.js";

export function createVoiceRouter({
    config,
    verifyIdToken,
    authorizeCapability,
    liveSpeechService
} = {}) {
    const router = Router();
    const requireFirebaseAuth = createRequireFirebaseAuth(verifyIdToken);
    const rateLimiter = createAssistantRateLimiter(config);

    router.post("/session", requireFirebaseAuth, rateLimiter, async (req, res, next) => {
        try {
            await authorizeCapability({
                uid: req.auth.uid,
                capability: "voice",
                consentCapability: "speaker"
            });
            const ticket = liveSpeechService.issueTicket(req.auth.uid);
            return res.status(201).json({ ticket, expiresInMs: 60_000 });
        } catch (error) {
            if (error?.code && error?.statusCode) {
                return next(new AppError(error.statusCode, error.code, error.message));
            }
            return next(error);
        }
    });

    return router;
}
