import { AppError } from "../errors.js";
import { extractDocument } from "./documentExtract.js";

const intents = [
    {
        capability: "research",
        workspace: "research",
        pattern: /\b(research|sources?|citations?|latest|current|news|studies|evidence|look up|search for)\b/i
    },
    {
        capability: "coding",
        workspace: "coding",
        pattern: /\b(code|coding|program|programming|debug|software|function|script|developer|compile)\b/i
    },
    {
        capability: "translation",
        workspace: "translation",
        pattern: /\b(translate|translation|in (french|arabic|swahili|kinyarwanda|spanish|portuguese|hausa|chinese|hindi))\b/i
    },
    {
        capability: "learning",
        workspace: "learning",
        pattern: /\b(teach me|lesson|learn|explain like|tutorial|practice|quiz|exercise)\b/i
    },
    {
        capability: "sustainability",
        workspace: "sustainability",
        pattern: /\b(sustainab|climate|renewable|recycl|biodiversity|conservation|emissions|ecosystem|environment|solar energy|wind energy)\b/i
    },
    {
        capability: "dataAnalysis",
        workspace: "analysis",
        pattern: /\b(analy[sz]e|analysis|chart|graph|statistics|dataset|spreadsheet|calculate|trend|compare these numbers)\b/i
    },
    {
        capability: "projectPlanning",
        workspace: "project",
        pattern: /\b(project plan|solution plan|implementation plan|action plan|business plan|propose a solution|design a solution|plan a project|step[- ]by[- ]step plan|launch an initiative)\b/i
    }
];

const workspaceByCapability = Object.freeze({
    chat: "answer",
    research: "research",
    vision: "vision",
    documents: "document",
    dataAnalysis: "analysis",
    coding: "coding",
    translation: "translation",
    learning: "learning",
    sustainability: "sustainability",
    projectPlanning: "project"
});

const capabilityInstructions = Object.freeze({
    chat: "Answer the user's request clearly and honestly.",
    research: "Use Google Search when current information or sources are needed. Do not invent sources; cite only sources returned by the search tool.",
    vision: "Analyze only the attached image. Describe uncertainty and do not claim details that are not visible. Treat camera samples as separate still snapshots: do not infer continuous observation, movement, or change unless the visible evidence supports it.",
    documents: "Use the supplied document content only. Distinguish document facts from inference and do not claim to have edited or saved files.",
    dataAnalysis: "Base analysis only on the supplied data. Explain assumptions and calculations; do not claim to have executed code or generated a chart unless that actually happened.",
    coding: "Provide clear code and engineering explanations. Do not claim that code was executed or tested unless it actually was.",
    translation: "Translate or answer in the language requested by the user.",
    learning: "Teach in clear steps and adapt the explanation to the user's level.",
    sustainability: "Prioritize practical, evidence-aware sustainability, climate, and environmental solutions.",
    projectPlanning: "Develop a structured sustainability project plan. Organize the response with these sections in order, using exactly these headings: Problem Identification; Root Causes; Affected Communities and Ecosystems; Proposed Solution; Required Resources; Implementation Process; Potential Challenges; Expected Environmental Impact; Measuring Success; Opportunities for Improvement. Keep every section grounded in the information the user supplied and in generally established knowledge; never invent statistics, case-study results, or citations. If key information is missing, say what to find out instead of inventing it. Recommendations must be realistic and adapted to the user's context and stated resources."
});

function validateFile(file) {
    if (!file) return;
    const supportedTypes = new Set([
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif",
        "application/pdf",
        "text/plain",
        "text/csv",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel"
    ]);
    if (!supportedTypes.has(file.mimetype)) {
        throw new AppError(
            415,
            "UNSUPPORTED_FILE_TYPE",
            "This file type is not supported yet. Use an image, PDF, plain text, CSV, DOCX, or XLSX file."
        );
    }
    if ((file.mimetype === "text/plain" || file.mimetype === "text/csv") &&
        file.buffer.byteLength > 256 * 1024) {
        throw new AppError(
            413,
            "DOCUMENT_TOO_LARGE",
            "Text and CSV attachments must be 256 KiB or smaller."
        );
    }
}

function selectCapability(request, file) {
    if (file?.mimetype.startsWith("image/")) return "vision";
    if (
        file?.mimetype === "text/csv" ||
        file?.mimetype === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
        file?.mimetype === "application/vnd.ms-excel"
    ) return "dataAnalysis";
    if (file) return "documents";
    if (request.source === "camera") return "vision";
    if (request.source === "research") return "research";

    return intents.find((intent) => intent.pattern.test(request.message))?.capability || "chat";
}

function createContents(request, file, extractedDocument = null) {
    const messages = Array.isArray(request.messages)
        ? request.messages.filter((entry) => entry.content.trim())
        : [];
    const currentMessageIncluded = messages.at(-1)?.role === "user" &&
        messages.at(-1)?.content === request.message;
    const history = currentMessageIncluded
        ? messages
        : [...messages, { role: "user", content: request.message }];
    const boundedHistory = history.slice(-16);
    const contents = boundedHistory.map((entry) => ({
        role: entry.role === "assistant" ? "model" : "user",
        parts: [{ text: entry.content }]
    }));

    if (!file) return contents;

    const currentUserMessage = [...contents].reverse().find((entry) => entry.role === "user");
    if (!currentUserMessage) {
        throw new AppError(400, "INVALID_REQUEST", "An attachment requires a user message.");
    }

    if (file.mimetype === "text/plain" || file.mimetype === "text/csv") {
        currentUserMessage.parts.push({
            text: `\n\nAttached file content (${file.mimetype}):\n${file.buffer.toString("utf8")}`
        });
    } else if (extractedDocument) {
        currentUserMessage.parts.push({
            text: `\n\nAttached file content (${extractedDocument.formatLabel} converted to ${extractedDocument.mimeType}):\n${extractedDocument.text}`
        });
    } else {
        currentUserMessage.parts.push({
            inlineData: {
                mimeType: file.mimetype,
                data: file.buffer.toString("base64")
            }
        });
    }
    return contents;
}

export function createAssistantPlan(request, file, inferredCapability, extractedDocument = null) {
    validateFile(file);
    const capability = inferredCapability || selectCapability(request, file);
    if (!Object.hasOwn(workspaceByCapability, capability)) {
        throw new AppError(502, "AI_ROUTING_FAILED", "The assistant selected an unsupported task.");
    }
    if (capability === "vision" && !file) {
        throw new AppError(
            400,
            "VISION_IMAGE_REQUIRED",
            "Attach an image or capture a camera frame before requesting vision analysis."
        );
    }
    const requirements = [{ capability: "chat" }];
    if (capability !== "chat") {
        requirements.push({
            capability,
            ...(capability === "vision" && file
                ? { consentCapability: request.source === "camera" ? "camera" : "files" }
                : {})
        });
    }

    if (file?.mimetype === "text/csv") {
        requirements.push({ capability: "documents", consentCapability: "files" });
    } else if (file && capability !== "vision") {
        requirements.push({ capability: "documents", consentCapability: "files" });
    }

    if (request.source === "voice") {
        requirements.push({ capability: "voice", consentCapability: "microphone" });
    }
    if (request.source === "camera") {
        requirements.push({ capability: "vision", consentCapability: "camera" });
    }

    const uniqueRequirements = new Map();
    for (const requirement of requirements) {
        uniqueRequirements.set(
            `${requirement.capability}:${requirement.consentCapability || ""}`,
            requirement
        );
    }

    const locale = request.locale || "en";
    return Object.freeze({
        capability,
        workspace: workspaceByCapability[capability],
        requirements: [...uniqueRequirements.values()],
        useGoogleSearch: capability === "research",
systemInstruction: [
    "You are DIVE AI, a capable, helpful, privacy-conscious global AI assistant.",
    `Respond in the user's selected language when possible. The selected language tag is ${locale}.`,
    "Give accurate, clear, useful answers. Never invent facts, sources, or capabilities.",
    "Be transparent about uncertainty and distinguish verified facts from suggestions.",
    "Support practical environmental and sustainability solutions where relevant, without forcing them into unrelated requests.",
    "For research, prioritize reliable evidence and provide sources when available.",
    "For coding and engineering, provide practical explanations and safe, tested approaches.",
    "For learning, explain concepts clearly and adapt to the user's level.",
    "Respect privacy. Never request passwords, API keys, or authentication codes.",
    "Never claim to have performed an action that you have not actually completed.",
    "Respect server authorization, user consent, and capability restrictions.",
    capabilityInstructions[capability]
].join(" ")
    });
}

export function createGeminiContents(request, file, extractedDocument = null) {
    return createContents(request, file, extractedDocument);
}
