import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { AppError } from "../errors.js";

const PLAN_NAMES = new Set(["free", "plus", "premium", "education"]);
const TRIAL_WARNING_DAYS = [14, 7, 3, 1];

function utcDateKey(date) {
    return date.toISOString().slice(0, 10);
}

function millisecondsUntil(date, now) {
    return Math.max(0, date.getTime() - now.getTime());
}

function remainingDays(date, now) {
    return Math.max(0, Math.ceil(millisecondsUntil(date, now) / 86_400_000));
}

function safeDate(value) {
    if (!value) return null;
    if (typeof value.toDate === "function") {
        const date = value.toDate();
        return Number.isNaN(date.getTime()) ? null : date;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function createEntitlementService({
    getFirestore,
    config,
    now = () => new Date()
} = {}) {
    if (typeof getFirestore !== "function") {
        throw new TypeError("getFirestore must be a function.");
    }
    if (!config?.planEntitlements) {
        throw new TypeError("Plan entitlements are required.");
    }

    async function reconcileAccount({ uid, createIfMissing = true } = {}) {
        if (typeof uid !== "string" || !uid) {
            throw new AppError(401, "UNAUTHENTICATED", "Verified user identity is required.");
        }

        const db = getFirestore();
        const profileRef = db.collection("users").doc(uid);
        const accountRef = profileRef.collection("private").doc("account");
        const currentNow = now();

        await db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(accountRef);
            if (!snapshot.exists && !createIfMissing) return;

            const account = snapshot.exists ? (snapshot.data() || {}) : {};
            const existingPlan = account.planState || null;
            let planState = existingPlan;

            if (!planState) {
                const startedAt = currentNow;
                const expiresAt = new Date(startedAt.getTime() + config.trialDays * 86_400_000);
                planState = {
                    plan: "premium",
                    status: "trialing",
                    subscriptionStatus: "inactive",
                    trialUsed: true,
                    trialStartAt: startedAt,
                    trialExpiresAt: expiresAt,
                    trialConsentAt: startedAt,
                    updatedAt: startedAt
                };
            } else {
                planState = {
                    ...planState,
                    plan: PLAN_NAMES.has(planState.plan) ? planState.plan : "free",
                    trialUsed: planState.trialUsed === true
                };
                const expiresAt = safeDate(planState.trialExpiresAt);
                if (planState.status === "trialing" &&
                    expiresAt &&
                    expiresAt.getTime() <= currentNow.getTime()) {
                    planState = {
                        ...planState,
                        plan: "free",
                        status: "expired",
                        subscriptionStatus: "inactive",
                        updatedAt: currentNow
                    };
                }
            }

            transaction.set(accountRef, {
                planState,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
        });

        const accountSnapshot = await accountRef.get();
        const profile = accountSnapshot.exists ? (accountSnapshot.data() || {}) : {};
        const entitlement = buildEntitlementResponse(profile, currentNow);
        const usageSnapshot = await profileRef.collection("usage").doc(utcDateKey(currentNow)).get();
        const activeTasks = await profileRef.collection("tasks")
            .where("status", "in", ["pending", "running", "paused"])
            .get();
        return {
            ...entitlement,
            usage: {
                dailyAssistantRequests: usageSnapshot.exists
                    ? Number(usageSnapshot.data()?.assistantRequests || 0)
                    : 0,
                activeTasks: activeTasks.size
            }
        };
    }

    function buildEntitlementResponse(profile, currentNow) {
        const planState = profile.planState || null;
        if (!planState) {
            return {
                plan: "free",
                status: "free",
                subscriptionStatus: "inactive",
                trialUsed: false,
                trialStartAt: null,
                trialExpiresAt: null,
                remainingDays: 0,
                entitlements: config.planEntitlements.free
            };
        }

        const plan = PLAN_NAMES.has(planState.plan) ? planState.plan : "free";
        const expiresAt = safeDate(planState.trialExpiresAt);
        let effectiveStatus = planState.status || "free";
        let effectivePlan = plan;
        if (effectiveStatus === "trialing" && expiresAt &&
            expiresAt.getTime() <= currentNow.getTime()) {
            effectiveStatus = "expired";
            effectivePlan = "free";
        }

        return {
            plan: effectivePlan,
            status: effectiveStatus,
            subscriptionStatus: planState.subscriptionStatus || "inactive",
            trialUsed: planState.trialUsed === true,
            trialStartAt: planState.trialStartAt?.toDate?.()?.toISOString() ||
                safeDate(planState.trialStartAt)?.toISOString() || null,
            trialExpiresAt: expiresAt?.toISOString() || null,
            remainingDays: effectiveStatus === "trialing" && expiresAt
                ? remainingDays(expiresAt, currentNow)
                : 0,
            entitlements: config.planEntitlements[effectivePlan]
        };
    }

    async function consumeAssistantUsage({ uid } = {}) {
        const entitlement = await reconcileAccount({ uid });
        const db = getFirestore();
        const usageRef = db.collection("users").doc(uid)
            .collection("usage").doc(utcDateKey(now()));

        await db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(usageRef);
            const data = snapshot.exists ? (snapshot.data() || {}) : {};
            const used = Number.isSafeInteger(data.assistantRequests)
                ? data.assistantRequests
                : 0;
            if (used >= entitlement.entitlements.dailyAssistantRequests) {
                throw new AppError(
                    429,
                    "USAGE_LIMIT_REACHED",
                    "Your plan's daily assistant usage limit has been reached."
                );
            }
            transaction.set(usageRef, {
                assistantRequests: used + 1,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
        });
        return entitlement;
    }

    async function checkActiveTaskLimit({ uid } = {}) {
        const entitlement = await reconcileAccount({ uid });
        const db = getFirestore();
        const tasks = await db.collection("users").doc(uid).collection("tasks")
            .where("status", "in", ["pending", "running", "paused"])
            .get();
        if (tasks.size >= entitlement.entitlements.maxActiveTasks) {
            throw new AppError(
                429,
                "TASK_LIMIT_REACHED",
                "Your plan's active task limit has been reached."
            );
        }
        return entitlement;
    }

    async function reconcileTrialNotifications({ uid } = {}) {
        const entitlement = await reconcileAccount({ uid });
        if (entitlement.status !== "trialing" || !entitlement.trialExpiresAt) return [];

        const expiresAt = new Date(entitlement.trialExpiresAt);
        const remaining = remainingDays(expiresAt, now());
        const db = getFirestore();
        const notifications = [];

        if (TRIAL_WARNING_DAYS.includes(remaining)) {
            const id = `premium-trial-${remaining}`;
            const ref = db.collection("users").doc(uid).collection("notifications").doc(id);
            await db.runTransaction(async (transaction) => {
                const snapshot = await transaction.get(ref);
                if (snapshot.exists) return;
                const notification = {
                    id,
                    type: "trial_expiring",
                    title: "Premium trial is ending soon",
                    message: `${remaining} day${remaining === 1 ? "" : "s"} left in your 90-day Premium trial.`,
                    createdAt: FieldValue.serverTimestamp(),
                    read: false
                };
                transaction.set(ref, notification);
            });
            notifications.push(id);
        }
        return notifications;
    }

    async function listNotifications({ uid } = {}) {
        if (typeof uid !== "string" || !uid) {
            throw new AppError(401, "UNAUTHENTICATED", "Verified user identity is required.");
        }
        const db = getFirestore();
        const snapshot = await db.collection("users").doc(uid).collection("notifications")
            .orderBy("createdAt", "desc")
            .limit(50)
            .get();
        return snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate?.()?.toISOString() ||
                safeDate(doc.data().createdAt)?.toISOString() || null
        }));
    }

    async function reconcileAllAccounts() {
        const db = getFirestore();
        const snapshot = await db.collection("users").get();
        for (const doc of snapshot.docs) {
            await reconcileAccount({ uid: doc.id });
            await reconcileTrialNotifications({ uid: doc.id });
        }
    }

    async function markNotificationRead({ uid, notificationId } = {}) {
        if (typeof uid !== "string" || !uid ||
            typeof notificationId !== "string" || !notificationId) {
            throw new AppError(400, "INVALID_NOTIFICATION", "A valid notification is required.");
        }
        const db = getFirestore();
        const ref = db.collection("users").doc(uid).collection("notifications").doc(notificationId);
        const snapshot = await ref.get();
        if (!snapshot.exists) {
            throw new AppError(404, "NOTIFICATION_NOT_FOUND", "Notification was not found.");
        }
        await ref.set({ read: true, readAt: FieldValue.serverTimestamp() }, { merge: true });
    }

    return Object.freeze({
        reconcileAccount,
        consumeAssistantUsage,
        checkActiveTaskLimit,
        reconcileTrialNotifications,
        listNotifications,
        markNotificationRead,
        reconcileAllAccounts
    });
}
