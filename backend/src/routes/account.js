import { Router } from "express";
import { createRequireFirebaseAuth } from "../middleware/auth.js";

export function createAccountRouter({
    config,
    verifyIdToken,
    entitlementService
} = {}) {
    const router = Router();
    const requireFirebaseAuth = createRequireFirebaseAuth(verifyIdToken);

    router.get("/", requireFirebaseAuth, async (req, res, next) => {
        try {
            if (!entitlementService) {
                return res.status(503).json({
                    error: {
                        code: "ENTITLEMENTS_NOT_CONFIGURED",
                        message: "Account entitlements are not configured."
                    }
                });
            }
            await entitlementService.reconcileTrialNotifications({ uid: req.auth.uid });
            const entitlement = await entitlementService.reconcileAccount({ uid: req.auth.uid });
            res.status(200).json({ account: entitlement });
        } catch (error) {
            next(error);
        }
    });

    router.get("/notifications", requireFirebaseAuth, async (req, res, next) => {
        try {
            if (!entitlementService) {
                throw new Error("Entitlements are not configured.");
            }
            res.status(200).json({
                notifications: await entitlementService.listNotifications({ uid: req.auth.uid })
            });
        } catch (error) {
            next(error);
        }
    });

    router.patch("/notifications/:notificationId/read", requireFirebaseAuth,
        async (req, res, next) => {
            try {
                if (!entitlementService) {
                    throw new Error("Entitlements are not configured.");
                }
                await entitlementService.markNotificationRead({
                    uid: req.auth.uid,
                    notificationId: req.params.notificationId
                });
                res.status(200).json({ notificationId: req.params.notificationId, read: true });
            } catch (error) {
                next(error);
            }
        });

    return router;
}
