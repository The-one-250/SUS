import { once } from "node:events";
import { json, Router } from "express";
import multer from "multer";
import { z } from "zod";
import { AppError } from "../errors.js";
import { analyzeCsv } from "../ai/dataAnalysis.js";
import { extractDocument, summarizeSpreadsheet } from "../ai/documentExtract.js";
import { createAssistantPlan, createGeminiContents } from "../ai/orchestrator.js";
import { authorizeCapability as defaultAuthorizeCapability } from "../authorization/capabilities.js";
import { createRequireFirebaseAuth } from "../middleware/auth.js";
import { createAssistantRateLimiter } from "../middleware/rateLimit.js";
import { createUploadConcurrencyLimiter } from "../middleware/uploadConcurrency.js";

const requestSchema = z.object({
    schemaVersion: z.literal(1).optional(),
    requestId: z.string().min(1).max(128).optional(),
    conversationId: z.string().min(1).max(128).optional(),
    message: z.string().trim().min(1).max(12_000),
    messages: z.array(z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(8_000)
    }).strict()).max(30).optional(),
    capability: z.enum([
        "auto", "conversation", "chat", "voice", "research", "vision",
        "document", "documents", "analysis", "chart", "coding", "translation",
        "learning", "sustainability", "answer", "projectPlanning", "project"
    ]).optional(),
    source: z.enum(["chat", "voice", "research", "camera"]).optional(),
    locale: z.string().min(2).max(35).optional(),
    // Kept for frontend preference compatibility; authorization never reads these client values.
    permissions: z.object({
        microphone: z.boolean().optional(),
        camera: z.boolean().optional(),
        files: z.boolean().optional(),
        internet: z.boolean().optional(),
        location: z.boolean().optional(),
        memory: z.boolean().optional(),
        speaker: z.boolean().optional(),
        externalTools: z.boolean().optional(),
        dataAnalysis: z.boolean().optional()
    }).strict().optional()
}).strict();

function validateAssistantRequest(req, _res, next) {
    let body = req.body;

    if (req.is("multipart/form-data")) {
        if (typeof req.body?.request !== "string") {
            return next(new AppError(
                400,
                "INVALID_REQUEST",
                "Multipart requests must include a JSON 'request' field."
            ));
        }
        try {
            body = JSON.parse(req.body.request);
        } catch {
            return next(new AppError(400, "INVALID_REQUEST", "Request field must contain valid JSON."));
        }
    }

    const result = requestSchema.safeParse(body);
    if (!result.success) {
        const details = result.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message
        }));
        return next(new AppError(
            400,
            "INVALID_REQUEST",
            "Assistant request failed validation.",
            details
        ));
    }

    req.assistantRequest = result.data;
    return next();
}

function extractCodeBlock(text) {
    const match = text.match(/```([A-Za-z0-9+#._-]*)\s*\n([\s\S]*?)\n?```/);
    if (!match) return null;
    return {
        code: match[2],
        codeTitle: match[1] ? `${match[1]} code` : "Code"
    };
}

const PROJECT_PLAN_SECTIONS = Object.freeze([
    "Problem Identification",
    "Root Causes",
    "Affected Communities and Ecosystems",
    "Proposed Solution",
    "Required Resources",
    "Implementation Process",
    "Potential Challenges",
    "Expected Environmental Impact",
    "Measuring Success",
    "Opportunities for Improvement"
]);

function parseProjectPlanSections(text) {
    const sections = [];
    const headingPattern = /^#{0,4}\s*\*{0,2}(Problem Identification|Root Causes|Affected Communities and Ecosystems|Proposed Solution|Required Resources|Implementation Process|Potential Challenges|Expected Environmental Impact|Measuring Success|Opportunities for Improvement)\*{0,2}\s*:?\s*$/i;
    const lines = text.split(/\r?\n/);
    let current = null;
    for (const line of lines) {
        const match = line.match(headingPattern);
        if (match) {
            if (current) sections.push(current);
            current = {
                heading: PROJECT_PLAN_SECTIONS.find((section) =>
                    section.toLowerCase() === match[1].toLowerCase()
                ),
                body: ""
            };
        } else if (current) {
            current.body += `${line}\n`;
        }
    }
    if (current) sections.push(current);
    return sections.length >= 3
        ? sections
            .map((section) => ({ heading: section.heading, body: section.body.trim() }))
            .filter((section) => section.body)
        : null;
}

export function createAssistantRouter({
    config,
    verifyIdToken,
    assistantProvider,
    authorizeCapability = defaultAuthorizeCapability,
    entitlementService
} = {}) {
    const router = Router();
    const requireFirebaseAuth = createRequireFirebaseAuth(verifyIdToken);
    const assistantRateLimiter = createAssistantRateLimiter(config);
    const uploadConcurrencyLimiter = createUploadConcurrencyLimiter(
        config.assistantUploadConcurrency
    );
    const parseJson = json({ limit: config.requestBodyLimitBytes });
    const upload = multer({
        storage: multer.memoryStorage(),
        limits: {
            fileSize: config.assistantMaxFileSizeBytes,
            files: 1,
            fields: 1,
            fieldSize: config.requestBodyLimitBytes,
            parts: 2
        }
    });

    router.post(
        "/",
        requireFirebaseAuth,
        assistantRateLimiter,
        parseJson,
        uploadConcurrencyLimiter,
        upload.single("files"),
        validateAssistantRequest,
        async (req, res, next) => {
            const requestId = req.assistantRequest.requestId || req.id;
            const abortController = new AbortController();
            res.on("close", () => {
                if (!res.writableEnded) abortController.abort();
            });

            const authorized = new Set();
            const authorize = async (requirement) => {
                const key = `${requirement.capability}:${requirement.consentCapability || ""}`;
                if (authorized.has(key)) return;
                await authorizeCapability({ uid: req.auth.uid, ...requirement });
                authorized.add(key);
            };

            let plan;
            let csvAnalysis = null;
            let extractedDocument = null;
            try {
                const canClassifyWithModel = !req.file &&
                    !["research", "camera"].includes(req.assistantRequest.source);
                if (canClassifyWithModel) {
                    await authorize({ capability: "chat" });
                    if (req.assistantRequest.source === "voice") {
                        await authorize({
                            capability: "voice",
                            consentCapability: "microphone"
                        });
                    }
                    if (!assistantProvider?.isConfigured?.()) {
                        throw new AppError(
                            503,
                            "AI_SERVICE_NOT_CONFIGURED",
                            "The AI service is not configured on the server."
                        );
                    }
                    const inferredCapability = await assistantProvider.classifyIntent({
                        message: req.assistantRequest.message,
                        locale: req.assistantRequest.locale,
                        signal: abortController.signal
                    });
                    plan = createAssistantPlan(req.assistantRequest, req.file, inferredCapability);
                } else {
                    plan = createAssistantPlan(req.assistantRequest, req.file);
                }

                for (const requirement of plan.requirements) {
                    await authorize(requirement);
                }

                if (
                    req.file?.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
                    req.file?.mimetype === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
                    req.file?.mimetype === "application/vnd.ms-excel"
                ) {
                    extractedDocument = await extractDocument(req.file);
                }
                if (req.file?.mimetype === "text/csv") {
                    csvAnalysis = analyzeCsv(req.file.buffer);
                } else if (extractedDocument?.kind === "spreadsheet") {
                    csvAnalysis = summarizeSpreadsheet(req.file.buffer, extractedDocument.formatLabel);
                }
                if (entitlementService) {
                    await entitlementService.consumeAssistantUsage({ uid: req.auth.uid });
                }
                if (!assistantProvider?.isConfigured?.()) {
                    throw new AppError(
                        503,
                        "AI_SERVICE_NOT_CONFIGURED",
                        "The AI service is not configured on the server."
                    );
                }
            } catch (error) {
                if (abortController.signal.aborted) return;
                throw error;
            }

            res.status(200);
            res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
            res.setHeader("Cache-Control", "no-store, no-transform");
            res.setHeader("X-Accel-Buffering", "no");
            res.flushHeaders();

            const send = async (event) => {
                if (res.destroyed || abortController.signal.aborted) return false;
                const hasCapacity = res.write(`${JSON.stringify({ requestId, ...event })}\n`);
                if (!hasCapacity) {
                    await once(res, "drain", { signal: abortController.signal });
                }
                return true;
            };

            const title = req.assistantRequest.message.slice(0, 120);
            let responseText = "";
            let sources = [];
            try {
                await send({
                    type: "activity",
                    capability: plan.capability,
                    workspace: plan.workspace,
                    activity: {
                        phase: "thinking",
                        title,
                        message: "DIVE is processing your request."
                    }
                });

                for await (const item of assistantProvider.stream({
                    contents: createGeminiContents(req.assistantRequest, req.file, extractedDocument),
                    systemInstruction: plan.systemInstruction,
                    useGoogleSearch: plan.useGoogleSearch,
                    signal: abortController.signal
                })) {
                    if (item.type === "text") {
                        responseText += item.text;
                        await send({ type: "delta", text: item.text });
                    } else if (item.type === "sources") {
                        sources = item.sources;
                        if (sources.length) {
                            await send({
                                type: "activity",
                                capability: plan.capability,
                                workspace: plan.workspace,
                                activity: {
                                    phase: "searching",
                                    title,
                                    message: "Google Search sources were returned for this response."
                                }
                            });
                        }
                    }
                }

                if (abortController.signal.aborted) return;
                if (csvAnalysis) {
                    const sourceLabel = extractedDocument?.formatLabel || "CSV";
                    const computedSummary = `\n\nComputed from the attached ${sourceLabel} data:\n${csvAnalysis.findings.join("\n")}`;
                    responseText += computedSummary;
                    await send({ type: "delta", text: computedSummary });
                }
                if (!responseText.trim()) {
                    throw new AppError(
                        502,
                        "AI_EMPTY_RESPONSE",
                        "The AI service returned an empty response."
                    );
                }
                const codeBlock = plan.capability === "coding"
                    ? extractCodeBlock(responseText)
                    : null;
                const projectPlan = plan.capability === "projectPlanning"
                    ? parseProjectPlanSections(responseText)
                    : null;
                await send({
                    type: "result",
                    capability: plan.capability,
                    workspace: plan.workspace,
                    result: {
                        text: responseText,
                        ...(csvAnalysis || {}),
                        ...(codeBlock || {}),
                        ...(projectPlan ? { projectPlan } : {}),
                        ...(sources.length ? { sources } : {})
                    }
                });
            } catch (error) {
                if (abortController.signal.aborted) return;
                if (error instanceof AppError) {
                    await send({ type: "error", message: error.message, code: error.code });
                    return;
                }
                next(error);
                return;
            } finally {
                if (!res.destroyed && !res.writableEnded) res.end();
            }
        }
    );

    return router;
}
