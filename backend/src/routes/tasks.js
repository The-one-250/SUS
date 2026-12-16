import { json, Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { createRequireFirebaseAuth } from "../middleware/auth.js";
import { AppError } from "../errors.js";

export function createTaskRouter({
    config,
    verifyIdToken,
    taskService
} = {}) {
    const router = Router();
    const requireFirebaseAuth = createRequireFirebaseAuth(verifyIdToken);

    router.post("/scheduler/run", async (req, res, next) => {
        try {
            const secret = typeof config.taskSchedulerSecret === "string"
                ? config.taskSchedulerSecret
                : "";
            const supplied = req.get("x-dive-scheduler-secret");
            if (!secret) {
                throw new AppError(503, "TASK_SCHEDULER_NOT_CONFIGURED",
                    "The hosted task scheduler is not configured.");
            }
            if (typeof supplied !== "string" ||
                supplied.length !== secret.length) {
                throw new AppError(401, "UNAUTHENTICATED",
                    "A valid scheduler secret is required.");
            }
            const suppliedBuffer = Buffer.from(supplied);
            const secretBuffer = Buffer.from(secret);
            if (!timingSafeEqual(suppliedBuffer, secretBuffer)) {
                throw new AppError(401, "UNAUTHENTICATED",
                    "A valid scheduler secret is required.");
            }
            if (!taskService) throw new AppError(503, "TASKS_NOT_CONFIGURED",
                "Task scheduling is not configured.");
            await taskService.processDueTasks();
            res.status(200).json({ scheduledScan: "completed" });
        } catch (error) {
            next(error);
        }
    });

    router.use(requireFirebaseAuth);
    router.use(json({ limit: config.requestBodyLimitBytes }));

    router.get("/", async (req, res, next) => {
        try {
            if (!taskService) throw new AppError(503, "TASKS_NOT_CONFIGURED", "Task scheduling is not configured.");
            res.status(200).json({ tasks: await taskService.listTasks({ uid: req.auth.uid }) });
        } catch (error) {
            next(error);
        }
    });

    router.post("/", async (req, res, next) => {
        try {
            if (!taskService) throw new AppError(503, "TASKS_NOT_CONFIGURED", "Task scheduling is not configured.");
            const task = await taskService.createTask({ uid: req.auth.uid, input: req.body });
            res.status(201).json({ task });
        } catch (error) {
            next(error);
        }
    });

    router.get("/:taskId", async (req, res, next) => {
        try {
            if (!taskService) throw new AppError(503, "TASKS_NOT_CONFIGURED", "Task scheduling is not configured.");
            res.status(200).json({ task: await taskService.getTask({
                uid: req.auth.uid,
                taskId: req.params.taskId
            }) });
        } catch (error) {
            next(error);
        }
    });

    router.patch("/:taskId", async (req, res, next) => {
        try {
            if (!taskService) throw new AppError(503, "TASKS_NOT_CONFIGURED", "Task scheduling is not configured.");
            const task = await taskService.updateTask({
                uid: req.auth.uid,
                taskId: req.params.taskId,
                input: req.body
            });
            res.status(200).json({ task });
        } catch (error) {
            next(error);
        }
    });

    router.post("/:taskId/action", async (req, res, next) => {
        try {
            if (!taskService) throw new AppError(503, "TASKS_NOT_CONFIGURED", "Task scheduling is not configured.");
            const action = typeof req.body?.action === "string" ? req.body.action : "";
            if (!["pause", "resume", "cancel"].includes(action)) {
                throw new AppError(400, "INVALID_TASK_ACTION", "Action must be pause, resume or cancel.");
            }
            const task = await taskService.setTaskStatus({
                uid: req.auth.uid,
                taskId: req.params.taskId,
                action
            });
            res.status(200).json({ task });
        } catch (error) {
            next(error);
        }
    });

    return router;
}
