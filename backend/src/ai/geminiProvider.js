import { AppError } from "../errors.js";

const API_ORIGIN = "https://generativelanguage.googleapis.com";
const taskCapabilities = [
    "chat",
    "research",
    "vision",
    "documents",
    "dataAnalysis",
    "coding",
    "translation",
    "learning",
    "sustainability",
    "projectPlanning"
];

function extractSources(candidate) {
    const chunks = candidate?.groundingMetadata?.groundingChunks;
    if (!Array.isArray(chunks)) return [];

    const sources = new Map();
    for (const chunk of chunks) {
        const web = chunk?.web;
        if (typeof web?.uri !== "string" || typeof web?.title !== "string") continue;

        try {
            const url = new URL(web.uri);
            if (url.protocol === "https:") {
                sources.set(url.href, { title: web.title, url: url.href });
            }
        } catch {
            continue;
        }
    }
    return [...sources.values()];
}

export class GeminiProvider {
    constructor({ apiKey, model, timeoutMs = 90_000, fetchImpl = globalThis.fetch } = {}) {
        this.apiKey = typeof apiKey === "string" ? apiKey.trim() : "";
        this.model = model || "gemini-3.5-flash-lite";
        this.timeoutMs = timeoutMs;
        this.fetchImpl = fetchImpl;
    }

    isConfigured() {
        return Boolean(this.apiKey);
    }

    async classifyIntent({ message, locale = "en", signal } = {}) {
        if (!this.isConfigured()) {
            throw new AppError(
                503,
                "AI_SERVICE_NOT_CONFIGURED",
                "The AI service is not configured on the server."
            );
        }

        const url = new URL(
            `/v1beta/models/${encodeURIComponent(this.model)}:generateContent`,
            API_ORIGIN
        );
        const timeoutSignal = AbortSignal.timeout(this.timeoutMs);
        const requestSignal = signal
            ? AbortSignal.any([signal, timeoutSignal])
            : timeoutSignal;
        let response;
        try {
            response = await this.fetchImpl(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": this.apiKey
                },
                body: JSON.stringify({
                    systemInstruction: {
                        parts: [{
                            text: "Classify the user's task for DIVE. Return only the schema-constrained capability. Choose research for requests needing current facts or sources; coding, translation, learning, or sustainability when relevant; projectPlanning when the user asks for a plan or solution to an environmental or community problem; dataAnalysis only for requests involving actual data or calculations; otherwise chat. No file or image is attached to this classification request, so do not select vision or documents. Do not execute tasks or use tools."
                        }]
                    },
                    contents: [{
                        role: "user",
                        parts: [{ text: `Language: ${locale}\nRequest: ${message}` }]
                    }],
                    generationConfig: {
                        responseMimeType: "application/json",
                        responseSchema: {
                            type: "OBJECT",
                            properties: {
                                capability: {
                                    type: "STRING",
                                    enum: taskCapabilities
                                }
                            },
                            required: ["capability"]
                        },
                        maxOutputTokens: 64
                    }
                }),
                signal: requestSignal
            });
        } catch (error) {
            if (signal?.aborted) throw error;
            if (timeoutSignal.aborted) {
                throw new AppError(504, "AI_PROVIDER_TIMEOUT", "The AI service timed out.");
            }
            console.error("Could not reach the Gemini intent classifier.", {
                error: error?.name || "NetworkError"
            });
            throw new AppError(502, "AI_PROVIDER_UNAVAILABLE", "The AI service is unavailable.");
        }
if (!response.ok) {
    let providerMessage = "No error message returned.";

    try {
        const errorPayload = await response.json();
        providerMessage = errorPayload.error?.message || providerMessage;
    } catch {
        // Keep the safe fallback message.
    }

    console.warn("Gemini intent classifier error:", {
        status: response.status,
        message: providerMessage.slice(0, 500)
    });

    throw new AppError(
        502,
        "AI_PROVIDER_ERROR",
        "The AI service could not classify this request."
    );
}

        let payload;
        try {
            payload = await response.json();
        } catch {
            throw new AppError(502, "AI_ROUTING_FAILED", "The AI service returned invalid routing data.");
        }
        const rawCapability = payload.candidates?.[0]?.content?.parts
            ?.find((part) => typeof part.text === "string")?.text;
        let classification;
        try {
            classification = JSON.parse(rawCapability || "");
        } catch {
            throw new AppError(502, "AI_ROUTING_FAILED", "The AI service returned invalid routing data.");
        }
        if (!taskCapabilities.includes(classification?.capability)) {
            throw new AppError(502, "AI_ROUTING_FAILED", "The AI service returned an unsupported task.");
        }
        return classification.capability;
    }

    async *stream({ contents, systemInstruction, useGoogleSearch = false, signal } = {}) {
        if (!this.isConfigured()) {
            throw new AppError(
                503,
                "AI_SERVICE_NOT_CONFIGURED",
                "The AI service is not configured on the server."
            );
        }

        const url = new URL(
            `/v1beta/models/${encodeURIComponent(this.model)}:streamGenerateContent`,
            API_ORIGIN
        );
        url.searchParams.set("alt", "sse");

        const timeoutSignal = AbortSignal.timeout(this.timeoutMs);
        const requestSignal = signal
            ? AbortSignal.any([signal, timeoutSignal])
            : timeoutSignal;
        let response;
        try {
            response = await this.fetchImpl(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": this.apiKey
                },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: systemInstruction }] },
                    contents,
                    generationConfig: { maxOutputTokens: 4096 },
                    ...(useGoogleSearch ? { tools: [{ google_search: {} }] } : {})
                }),
                signal: requestSignal
            });
        } catch (error) {
            if (signal?.aborted) throw error;
            if (timeoutSignal.aborted) {
                throw new AppError(504, "AI_PROVIDER_TIMEOUT", "The AI service timed out.");
            }
            console.error("Could not reach the Gemini provider.", {
                error: error?.name || "NetworkError"
            });
            throw new AppError(502, "AI_PROVIDER_UNAVAILABLE", "The AI service is unavailable.");
        }

        if (!response.ok) {
            console.warn("Gemini provider returned a non-success status.", {
                status: response.status
            });
            throw new AppError(
                502,
                "AI_PROVIDER_ERROR",
                "The AI service could not complete this request."
            );
        }
        if (!response.body) {
            throw new AppError(502, "AI_PROVIDER_ERROR", "The AI service returned no response stream.");
        }

        let hasText = false;
        let buffer = "";
        let dataLines = [];
        let readerFailed = false;
        let finishReason = null;
        const sources = new Map();
        const decoder = new TextDecoder();

        const consumePayload = function* (rawPayload) {
            if (!rawPayload || rawPayload === "[DONE]") return;

            let payload;
            try {
                payload = JSON.parse(rawPayload);
            } catch {
                throw new AppError(502, "AI_PROVIDER_ERROR", "The AI service returned invalid data.");
            }

            if (payload.promptFeedback?.blockReason) {
                throw new AppError(
                    422,
                    "AI_REQUEST_BLOCKED",
                    "The AI service could not process this request."
                );
            }

            const candidate = payload.candidates?.[0];
            if (typeof candidate?.finishReason === "string") {
                finishReason = candidate.finishReason;
            }
            for (const source of extractSources(candidate)) {
                sources.set(source.url, source);
            }

            const parts = candidate?.content?.parts;
            if (!Array.isArray(parts)) return;
            for (const part of parts) {
                if (typeof part.text === "string" && part.text && part.thought !== true) {
                    hasText = true;
                    yield { type: "text", text: part.text };
                }
            }
        };

        const consumeLine = function* (line) {
            if (line === "") {
                const payload = dataLines.join("\n");
                dataLines = [];
                yield* consumePayload(payload);
            } else if (line.startsWith("data:")) {
                dataLines.push(line.slice(5).trimStart());
            }
        };

        try {
            for await (const chunk of response.body) {
                buffer += decoder.decode(chunk, { stream: true });
                const lines = buffer.split(/\r?\n/);
                buffer = lines.pop() || "";
                for (const line of lines) yield* consumeLine(line);
            }
            buffer += decoder.decode();
            if (buffer) yield* consumeLine(buffer);
            if (dataLines.length) yield* consumePayload(dataLines.join("\n"));
        } catch (error) {
            if (signal?.aborted) throw error;
            if (timeoutSignal.aborted) {
                throw new AppError(504, "AI_PROVIDER_TIMEOUT", "The AI service timed out.");
            }
            if (error instanceof AppError) throw error;
            readerFailed = true;
            console.error("Gemini response stream failed.", {
                error: error?.name || "StreamError"
            });
        }

        if (readerFailed) {
            throw new AppError(502, "AI_PROVIDER_UNAVAILABLE", "The AI response stream was interrupted.");
        }
        if (!hasText) {
            throw new AppError(502, "AI_EMPTY_RESPONSE", "The AI service returned an empty response.");
        }
        if (finishReason && finishReason !== "STOP") {
            if (["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII"].includes(finishReason)) {
                throw new AppError(
                    422,
                    "AI_REQUEST_BLOCKED",
                    "The AI service could not complete this response safely."
                );
            }
            throw new AppError(
                502,
                "AI_INCOMPLETE_RESPONSE",
                "The AI service returned an incomplete response."
            );
        }
        yield { type: "sources", sources: [...sources.values()] };
    }
}
