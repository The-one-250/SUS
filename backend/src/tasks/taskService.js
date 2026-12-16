import { createHash, randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { AppError } from "../errors.js";

const TASK_KINDS = new Set(["assistant", "topic_monitor", "reminder"]);
const SCHEDULE_TYPES = new Set(["immediate", "once", "daily", "weekly"]);

function safeDate(value) {
    if (!value) return null;
    if (typeof value.toDate === "function") {
        const date = value.toDate();
        return Number.isNaN(date.getTime()) ? null : date;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

function serializeTask(id, data) {
    return {
        id,
        ...data,
        nextRunAt: safeDate(data.nextRunAt)?.toISOString() || null,
        createdAt: safeDate(data.createdAt)?.toISOString() || null,
        updatedAt: safeDate(data.updatedAt)?.toISOString() || null,
        lastRunAt: safeDate(data.lastRunAt)?.toISOString() || null,
        claimedAt: safeDate(data.claimedAt)?.toISOString() || null
    };
}

function nextRecurringRun(schedule, from) {
    const date = new Date(from);
    if (schedule.type === "daily") {
        date.setUTCDate(date.getUTCDate() + 1);
    } else if (schedule.type === "weekly") {
        date.setUTCDate(date.getUTCDate() + 7);
    }
    return date;
}

export function createTaskService({
    getFirestore,
    entitlementService,
    assistantProvider,
    config,
    now = () => new Date()
} = {}) {
    if (typeof getFirestore !== "function") throw new TypeError("getFirestore must be a function.");
    const activeExecutions = new Map();

    function normalizeSchedule(input) {
        const schedule = input && typeof input === "object" ? input : {};
        const type = SCHEDULE_TYPES.has(schedule.type) ? schedule.type : "immediate";
        if (type === "immediate") return { type };
        if (type === "once" || type === "daily" || type === "weekly") {
            const nextRunAt = safeDate(schedule.nextRunAt);
            if (!nextRunAt) {
                throw new AppError(400, "INVALID_TASK_SCHEDULE", "A valid nextRunAt date is required.");
            }
            return { type, nextRunAt };
        }
        throw new AppError(400, "INVALID_TASK_SCHEDULE", "Unsupported task schedule.");
    }

    function normalizeTask(input) {
        const title = typeof input?.title === "string" ? input.title.trim() : "";
        const description = typeof input?.description === "string" ? input.description.trim() : "";
        const kind = TASK_KINDS.has(input?.kind) ? input.kind : "assistant";
        if (title.length < 1 || title.length > 160) {
            throw new AppError(400, "INVALID_TASK", "Task title must be 1 to 160 characters.");
        }
        if (description.length < 1 || description.length > 4000) {
            throw new AppError(400, "INVALID_TASK", "Task description must be 1 to 4000 characters.");
        }
        return {
            title,
            description,
            kind,
            schedule: normalizeSchedule(input?.schedule)
        };
    }

    async function createTask({ uid, input } = {}) {
        if (typeof uid !== "string" || !uid) {
            throw new AppError(401, "UNAUTHENTICATED", "Verified user identity is required.");
        }
        const task = normalizeTask(input);
        if (entitlementService) {
            await entitlementService.checkActiveTaskLimit({ uid });
        }

        const db = getFirestore();
        const scheduleKey = JSON.stringify(task.schedule);
        const jobKey = createHash("sha256")
            .update(`${uid}\n${task.kind}\n${task.title}\n${task.description}\n${scheduleKey}`)
            .digest("hex");
        const tasksRef = db.collection("users").doc(uid).collection("tasks");

        const id = randomUUID();
        const currentNow = now();
        const firstRun = task.schedule.type === "immediate"
            ? currentNow
            : task.schedule.nextRunAt;
        await db.runTransaction(async (transaction) => {
            const duplicate = await transaction.get(
                tasksRef.where("jobKey", "==", jobKey).limit(100)
            );
            if (duplicate.docs.some((doc) =>
                ["pending", "running", "paused"].includes(doc.data().status))) {
                throw new AppError(409, "DUPLICATE_TASK", "This identical task is already active.");
            }
            transaction.set(tasksRef.doc(id), {
                ...task,
                schedule: task.schedule,
                nextRunAt: firstRun,
                status: "pending",
                lastRunStatus: null,
                attempts: 0,
                jobKey,
                createdAt: currentNow,
                updatedAt: currentNow
            });
        });
        const created = (await tasksRef.doc(id).get()).data();
        return serializeTask(id, created);
    }

    async function listTasks({ uid } = {}) {
        const db = getFirestore();
        const snapshot = await db.collection("users").doc(uid).collection("tasks")
            .orderBy("createdAt", "desc")
            .limit(100)
            .get();
        return snapshot.docs.map((doc) => serializeTask(doc.id, doc.data()));
    }

    async function getTask({ uid, taskId } = {}) {
        const db = getFirestore();
        const snapshot = await db.collection("users").doc(uid).collection("tasks").doc(taskId).get();
        if (!snapshot.exists) throw new AppError(404, "TASK_NOT_FOUND", "Task was not found.");
        return serializeTask(snapshot.id, snapshot.data());
    }

    async function updateTask({ uid, taskId, input } = {}) {
        const db = getFirestore();
        const ref = db.collection("users").doc(uid).collection("tasks").doc(taskId);
        const snapshot = await ref.get();
        if (!snapshot.exists) throw new AppError(404, "TASK_NOT_FOUND", "Task was not found.");
        const current = snapshot.data();
        if (!["pending", "paused"].includes(current.status)) {
            throw new AppError(409, "TASK_NOT_EDITABLE", "Only pending or paused tasks can be edited.");
        }
        const task = normalizeTask({ ...current, ...input });
        const scheduleKey = JSON.stringify(task.schedule);
        const jobKey = createHash("sha256")
            .update(`${uid}\n${task.kind}\n${task.title}\n${task.description}\n${scheduleKey}`)
            .digest("hex");
        await ref.set({
            ...task,
            jobKey,
            nextRunAt: task.schedule.type === "immediate"
                ? now()
                : task.schedule.nextRunAt,
            updatedAt: now()
        }, { merge: true });
        return getTask({ uid, taskId });
    }

    async function setTaskStatus({ uid, taskId, action } = {}) {
        const db = getFirestore();
        const ref = db.collection("users").doc(uid).collection("tasks").doc(taskId);
        const snapshot = await ref.get();
        if (!snapshot.exists) throw new AppError(404, "TASK_NOT_FOUND", "Task was not found.");
        const current = snapshot.data();
        if (action === "pause" && ["pending", "running"].includes(current.status)) {
            await ref.set({ status: "paused", updatedAt: now() }, { merge: true });
            activeExecutions.get(ref.path)?.abort();
        } else if (action === "resume" && current.status === "paused") {
            await ref.set({ status: "pending", updatedAt: now() }, { merge: true });
        } else if (action === "cancel" &&
            ["pending", "paused", "running", "failed"].includes(current.status)) {
            await ref.set({ status: "cancelled", updatedAt: now() }, { merge: true });
            activeExecutions.get(ref.path)?.abort();
            await createNotification(db, uid, {
                type: "task_cancelled",
                title: "Task cancelled",
                message: `Cancelled: ${current.title}`
            });
        } else {
            throw new AppError(409, "INVALID_TASK_ACTION", `Task cannot be ${action}ed from ${current.status}.`);
        }
        return getTask({ uid, taskId });
    }

    async function createNotification(db, uid, notification) {
        await db.collection("users").doc(uid).collection("notifications").doc(randomUUID()).set({
            ...notification,
            read: false,
            createdAt: FieldValue.serverTimestamp()
        });
    }

    async function executeTask(doc) {
        const data = doc.data();
        if (!assistantProvider?.isConfigured?.()) {
            throw new Error("The AI service is not configured.");
        }
        if (data.kind === "reminder") {
            return `Reminder: ${data.title}`;
        }
        const useGoogleSearch = data.kind === "topic_monitor";
        const uid = doc.ref.path.split("/")[1];
        if (useGoogleSearch) {
            if (!config.enabledAiCapabilities?.includes("research")) {
                throw new Error("Research is disabled by server policy.");
            }
            const profile = await getFirestore()
                .collection("users").doc(uid).get();
            if (profile.data()?.permissionSettings?.internet !== true) {
                throw new Error("Internet consent is required for topic monitoring.");
            }
        }
        if (entitlementService) {
            await entitlementService.consumeAssistantUsage({ uid });
        }
        const controller = new AbortController();
        activeExecutions.set(doc.ref.path, controller);
        let text = "";
        try {
            for await (const item of assistantProvider.stream({
                contents: [{
                    role: "user",
                    parts: [{ text: data.description }]
                }],
                systemInstruction: useGoogleSearch
                    ? "You are DIVE monitoring a user-selected topic. Perform research only because the user explicitly requested this task. Cite only Google Search sources returned by the tool. Never imply an external action occurred."
                    : "You are DIVE executing a scheduled user task. Complete the task honestly, clearly and without claiming an external action occurred.",
                useGoogleSearch,
                signal: AbortSignal.any([
                    controller.signal,
                    AbortSignal.timeout(config.assistantTaskTimeoutMs || 90_000)
                ])
            })) {
                if (item.type === "text") text += item.text;
            }
        } finally {
            activeExecutions.delete(doc.ref.path);
        }
        if (!text.trim()) throw new Error("The scheduled task returned no result.");
        return text.trim();
    }

    async function processDueTasks() {
        const db = getFirestore();
        const currentNow = now();
        const staleRunning = await db.collectionGroup("tasks")
            .where("status", "==", "running")
            .get();
        for (const doc of staleRunning.docs) {
            const data = doc.data();
            const claimedAt = safeDate(data.claimedAt);
            if (!claimedAt ||
                currentNow.getTime() - claimedAt.getTime() <
                (config.taskStaleRunningMs || 900_000)) continue;
            await db.runTransaction(async (transaction) => {
                const snapshot = await transaction.get(doc.ref);
                if (!snapshot.exists) return;
                const current = snapshot.data();
                if (current.status !== "running") return;
                transaction.set(doc.ref, {
                    status: "pending",
                    lastRunStatus: "retrying",
                    lastError: "The worker stopped before the task completed.",
                    nextRunAt: new Date(currentNow.getTime() + (config.taskRetryBackoffMs || 60_000)),
                    updatedAt: currentNow
                }, { merge: true });
            });
        }
        const due = await db.collectionGroup("tasks")
            .where("status", "==", "pending")
            .get();

        for (const doc of due.docs) {
            const data = doc.data();
            const nextRunAt = safeDate(data.nextRunAt);
            if (!nextRunAt || nextRunAt.getTime() > currentNow.getTime()) continue;

            const claimed = await db.runTransaction(async (transaction) => {
                const snapshot = await transaction.get(doc.ref);
                if (!snapshot.exists) return false;
                const current = snapshot.data();
                if (current.status !== "pending") return false;
                const runAt = safeDate(current.nextRunAt);
                if (!runAt || runAt.getTime() > currentNow.getTime()) return false;
                transaction.set(doc.ref, {
                    status: "running",
                    claimedAt: currentNow,
                    attempts: Number.isSafeInteger(current.attempts) ? current.attempts + 1 : 1,
                    updatedAt: currentNow
                }, { merge: true });
                return true;
            });
            if (!claimed) continue;

            const runningSnapshot = await doc.ref.get();
            const running = runningSnapshot.data();
            try {
                const result = await executeTask(doc);
                const latest = await doc.ref.get();
                if (!latest.exists || ["cancelled", "paused"].includes(latest.data().status)) {
                    continue;
                }
                const schedule = running.schedule || { type: "immediate" };
                const recurring = ["daily", "weekly"].includes(schedule.type);
                const completion = recurring
                    ? {
                        status: "pending",
                        nextRunAt: nextRecurringRun(schedule, now()),
                        lastRunStatus: "completed",
                        lastRunAt: now(),
                        lastResult: result.slice(0, 4000),
                        updatedAt: now()
                    }
                    : {
                        status: "completed",
                        lastRunStatus: "completed",
                        lastRunAt: now(),
                        lastResult: result.slice(0, 4000),
                        updatedAt: now()
                    };
                await doc.ref.set(completion, { merge: true });
                const uid = doc.ref.path.split("/")[1];
                await createNotification(db, uid, {
                    type: "task_completed",
                    title: "DIVE task completed",
                    message: recurring
                        ? `${running.title} completed. The next run is scheduled.`
                        : `${running.title} completed.`,
                    taskId: doc.id
                });
            } catch (error) {
                const latest = await doc.ref.get();
                if (latest.exists &&
                    ["cancelled", "paused"].includes(latest.data().status)) {
                    continue;
                }
                const attempts = Number.isSafeInteger(running.attempts) ? running.attempts : 1;
                const retryLimit = config.taskRetryLimit;
                if (attempts <= retryLimit) {
                    await doc.ref.set({
                        status: "pending",
                        lastRunStatus: "retrying",
                        lastError: error instanceof Error ? error.message.slice(0, 500) : "Task failed.",
                        nextRunAt: new Date(now().getTime() + config.taskRetryBackoffMs),
                        updatedAt: now()
                    }, { merge: true });
                } else {
                    await doc.ref.set({
                        status: "failed",
                        lastRunStatus: "failed",
                        lastError: error instanceof Error ? error.message.slice(0, 500) : "Task failed.",
                        updatedAt: now()
                    }, { merge: true });
                    const uid = doc.ref.path.split("/")[1];
                    await createNotification(db, uid, {
                        type: "task_failed",
                        title: "DIVE task failed",
                        message: `${running.title} failed after ${attempts} attempt${attempts === 1 ? "" : "s"}.`,
                        taskId: doc.id
                    });
                }
            }
        }
    }

    return Object.freeze({
        createTask,
        listTasks,
        getTask,
        updateTask,
        setTaskStatus,
        processDueTasks
    });
}
