import assert from "node:assert/strict";
import test from "node:test";
import { createTaskService } from "../src/tasks/taskService.js";

function createTaskFirestoreMock() {
    const tasks = new Map();
    const notifications = new Map();

    function taskDocument(id) {
        return {
            id,
            path: `users/test-user/tasks/${id}`,
            get: async () => ({
                exists: tasks.has(id),
                id,
                data: () => tasks.get(id),
                ref: taskDocument(id)
            }),
            set: async (values, options) => {
                const previous = options?.merge ? (tasks.get(id) || {}) : {};
                tasks.set(id, { ...previous, ...values });
            }
        };
    }

    const tasksRef = {
        doc: (id) => taskDocument(id),
        where: () => ({
            limit: () => ({
                get: async () => ({ docs: [] })
            })
        }),
        orderBy: () => ({
            limit: () => ({
                get: async () => ({
                    docs: [...tasks.values()].map((data) => ({
                        id: data.id,
                        data: () => data
                    }))
                })
            })
        })
    };

    const db = {
        collection: (name) => {
            if (name !== "users") throw new Error("Unexpected collection.");
            return {
                doc: () => ({
                    collection: (subName) => subName === "tasks"
                        ? tasksRef
                        : {
                            doc: (id) => ({
                                set: async (values) => notifications.set(id, values)
                            })
                        }
                })
            };
        },
        collectionGroup: () => ({
            where: () => ({ get: async () => [] })
        }),
        runTransaction: async (callback) => callback({
            get: async () => ({ docs: [] }),
            set: (doc, values) => {
                tasks.set(doc.id, { ...values, id: doc.id });
            }
        })
    };

    return {
        getFirestore: () => db,
        tasks,
        notifications
    };
}

test("task creation validates and persists a pending task", async () => {
    const mock = createTaskFirestoreMock();
    const service = createTaskService({
        getFirestore: mock.getFirestore,
        entitlementService: {
            checkActiveTaskLimit: async () => ({})
        },
        assistantProvider: {
            isConfigured: () => true
        },
        config: {
            taskRetryLimit: 3,
            taskRetryBackoffMs: 60_000,
            taskStaleRunningMs: 900_000,
            enabledAiCapabilities: ["chat"]
        },
        now: () => new Date("2026-01-01T00:00:00.000Z")
    });

    const task = await service.createTask({
        uid: "test-user",
        input: {
            title: "Prepare a reminder",
            description: "Review the project plan.",
            kind: "reminder",
            schedule: { type: "immediate" }
        }
    });

    assert.equal(task.status, "pending");
    assert.equal(task.title, "Prepare a reminder");
    assert.equal(task.attempts, 0);
});

test("paused tasks can resume and running tasks can pause or cancel", async () => {
    const mock = createTaskFirestoreMock();
    const service = createTaskService({
        getFirestore: mock.getFirestore,
        entitlementService: {
            checkActiveTaskLimit: async () => ({})
        },
        assistantProvider: { isConfigured: () => true },
        config: {
            taskRetryLimit: 3,
            taskRetryBackoffMs: 60_000,
            taskStaleRunningMs: 900_000,
            enabledAiCapabilities: ["chat"]
        },
        now: () => new Date("2026-01-01T00:00:00.000Z")
    });

    const task = await service.createTask({
        uid: "test-user",
        input: {
            title: "Pause test",
            description: "Test lifecycle controls.",
            kind: "reminder",
            schedule: { type: "immediate" }
        }
    });

    const paused = await service.setTaskStatus({
        uid: "test-user",
        taskId: task.id,
        action: "pause"
    });
    assert.equal(paused.status, "paused");

    const resumed = await service.setTaskStatus({
        uid: "test-user",
        taskId: task.id,
        action: "resume"
    });
    assert.equal(resumed.status, "pending");

    const cancelled = await service.setTaskStatus({
        uid: "test-user",
        taskId: task.id,
        action: "cancel"
    });
    assert.equal(cancelled.status, "cancelled");
});
