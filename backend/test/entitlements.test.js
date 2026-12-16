import assert from "node:assert/strict";
import test from "node:test";
import { createEntitlementService } from "../src/billing/entitlements.js";

function createFirestoreMock(initialProfile = {}) {
    let profile = { ...initialProfile };
    let privateAccount = initialProfile.planState
        ? { planState: initialProfile.planState }
        : {};
    let usageRequests = 0;
    const profileRef = {
        get: async () => ({
            exists: Object.keys(profile).length > 0,
            data: () => ({ ...profile })
        }),
        collection: (name) => ({
            doc: (id) => ({
                get: async () => ({
                    exists: name === "private" && id === "account"
                        ? Object.keys(privateAccount).length > 0
                        : name === "usage"
                            ? usageRequests > 0
                            : false,
                    data: () => name === "private" && id === "account"
                        ? { ...privateAccount }
                        : name === "usage"
                            ? { assistantRequests: usageRequests }
                            : null
                }),
                set: async (values) => {
                    if (name === "private" && id === "account") {
                        privateAccount = { ...privateAccount, ...values };
                    } else if (name === "usage") {
                        usageRequests = values.assistantRequests || 0;
                    }
                },
                id
            }),
            where: () => ({
                get: async () => ({ size: 0, docs: [] })
            })
        })
    };
    const db = {
        collection: (name) => name === "users"
            ? { doc: () => profileRef, get: async () => [] }
            : null,
        runTransaction: async (callback) => callback({
            get: async (ref) => ref?.id === "account"
                ? {
                    exists: Object.keys(privateAccount).length > 0,
                    data: () => ({ ...privateAccount })
                }
                : {
                    exists: usageRequests > 0,
                    data: () => ({ assistantRequests: usageRequests })
                },
            set: (ref, values) => {
                profile = { ...profile, ...values };
                if (values.planState) privateAccount = { ...privateAccount, ...values };
                if (Number.isSafeInteger(values.assistantRequests)) {
                    usageRequests = values.assistantRequests;
                }
            }
        })
    };
    return {
        getFirestore: () => db,
        getProfile: () => profile
    };
}

const config = {
    trialDays: 90,
    planEntitlements: {
        free: { dailyAssistantRequests: 20, maxActiveTasks: 3 },
        plus: { dailyAssistantRequests: 100, maxActiveTasks: 20 },
        premium: { dailyAssistantRequests: 1000, maxActiveTasks: 100 },
        education: { dailyAssistantRequests: 500, maxActiveTasks: 50 }
    }
};

test("a new Firebase account receives one 90-day Premium trial", async () => {
    const mock = createFirestoreMock();
    const start = new Date("2026-01-01T00:00:00.000Z");
    const service = createEntitlementService({
        getFirestore: mock.getFirestore,
        config,
        now: () => start
    });

    const first = await service.reconcileAccount({ uid: "new-user" });
    const second = await service.reconcileAccount({ uid: "new-user" });

    assert.equal(first.plan, "premium");
    assert.equal(first.status, "trialing");
    assert.equal(first.trialUsed, true);
    assert.equal(first.remainingDays, 90);
    assert.equal(second.trialStartAt, first.trialStartAt);
    assert.equal(second.trialExpiresAt, first.trialExpiresAt);
});

test("an expired Premium trial returns automatically to Free", async () => {
    const startedAt = new Date("2026-01-01T00:00:00.000Z");
    const expiresAt = new Date("2026-04-01T00:00:00.000Z");
    const mock = createFirestoreMock({
        planState: {
            plan: "premium",
            status: "trialing",
            subscriptionStatus: "inactive",
            trialUsed: true,
            trialStartAt: startedAt,
            trialExpiresAt: expiresAt
        }
    });
    const service = createEntitlementService({
        getFirestore: mock.getFirestore,
        config,
        now: () => new Date("2026-04-02T00:00:00.000Z")
    });

    const entitlement = await service.reconcileAccount({ uid: "trial-user" });
    assert.equal(entitlement.plan, "free");
    assert.equal(entitlement.status, "expired");
    assert.equal(entitlement.remainingDays, 0);
});

test("daily assistant usage is bounded by the effective plan", async () => {
    const mock = createFirestoreMock({
        planState: {
            plan: "free",
            status: "free",
            subscriptionStatus: "inactive",
            trialUsed: true
        }
    });
    const service = createEntitlementService({
        getFirestore: mock.getFirestore,
        config: {
            ...config,
            planEntitlements: {
                ...config.planEntitlements,
                free: { dailyAssistantRequests: 1, maxActiveTasks: 1 }
            }
        },
        now: () => new Date("2026-01-01T00:00:00.000Z")
    });

    await service.reconcileAccount({ uid: "limited-user" });
    await service.consumeAssistantUsage({ uid: "limited-user" });
    await assert.rejects(
        service.consumeAssistantUsage({ uid: "limited-user" }),
        { code: "USAGE_LIMIT_REACHED" }
    );
});
