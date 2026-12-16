import assert from "node:assert/strict";
import test from "node:test";
import { GeminiProvider } from "../src/ai/geminiProvider.js";

function sseResponse(events, status = 200) {
    const source = events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("");
    const encoded = new TextEncoder().encode(source);
    const body = new ReadableStream({
        start(controller) {
            controller.enqueue(encoded.slice(0, 17));
            controller.enqueue(encoded.slice(17));
            controller.close();
        }
    });
    return new Response(body, {
        status,
        headers: { "Content-Type": "text/event-stream" }
    });
}

test("Gemini text streams produce deltas and validated grounding sources", async () => {
    let requestUrl;
    let requestOptions;
    const provider = new GeminiProvider({
        apiKey: "test-api-key",
        model: "test-model",
        fetchImpl: async (url, options) => {
            requestUrl = url;
            requestOptions = options;
            return sseResponse([
                { candidates: [{ content: { parts: [{ text: "A grounded " }] } }] },
                {
                    candidates: [{
                        content: { parts: [{ text: "answer." }] },
                        groundingMetadata: {
                            groundingChunks: [
                                { web: { title: "Source", uri: "https://example.test/article" } },
                                { web: { title: "Unsafe", uri: "javascript:alert(1)" } }
                            ]
                        }
                    }]
                }
            ]);
        }
    });
    const items = [];
    for await (const item of provider.stream({
        contents: [{ role: "user", parts: [{ text: "Find evidence." }] }],
        systemInstruction: "Be accurate.",
        useGoogleSearch: true
    })) {
        items.push(item);
    }

    assert.deepEqual(items.filter((item) => item.type === "text").map(({ text }) => text), [
        "A grounded ",
        "answer."
    ]);
    assert.deepEqual(items.at(-1), {
        type: "sources",
        sources: [{ title: "Source", url: "https://example.test/article" }]
    });
    assert.equal(new URL(requestUrl).searchParams.has("key"), false);
    assert.equal(requestOptions.headers["x-goog-api-key"], "test-api-key");
    assert.deepEqual(JSON.parse(requestOptions.body).tools, [{ google_search: {} }]);
});

test("Gemini intent classification is schema constrained and uses the server API-key header", async () => {
    let requestOptions;
    const provider = new GeminiProvider({
        apiKey: "test-api-key",
        model: "test-model",
        fetchImpl: async (_url, options) => {
            requestOptions = options;
            return Response.json({
                candidates: [{
                    content: { parts: [{ text: '{"capability":"research"}' }] }
                }]
            });
        }
    });

    assert.equal(await provider.classifyIntent({
        message: "What are the latest solar studies?",
        locale: "en"
    }), "research");
    assert.equal(requestOptions.headers["x-goog-api-key"], "test-api-key");
    assert.equal(JSON.parse(requestOptions.body).tools, undefined);
});

test("Gemini provider rejects incomplete and blocked candidate finishes", async () => {
    const incomplete = new GeminiProvider({
        apiKey: "test-api-key",
        fetchImpl: async () => sseResponse([
            { candidates: [{ content: { parts: [{ text: "Partial answer" }] }, finishReason: "MAX_TOKENS" }] }
        ])
    });
    await assert.rejects(async () => {
        for await (const _item of incomplete.stream({ contents: [] })) {
            // Drain stream.
        }
    }, { code: "AI_INCOMPLETE_RESPONSE" });

    const blocked = new GeminiProvider({
        apiKey: "test-api-key",
        fetchImpl: async () => sseResponse([
            { candidates: [{ content: { parts: [{ text: "Blocked" }] }, finishReason: "SAFETY" }] }
        ])
    });
    await assert.rejects(async () => {
        for await (const _item of blocked.stream({ contents: [] })) {
            // Drain stream.
        }
    }, { code: "AI_REQUEST_BLOCKED" });
});

test("Gemini provider reports missing configuration without contacting the provider", async () => {
    const provider = new GeminiProvider({ apiKey: "" });

    await assert.rejects(async () => {
        for await (const _item of provider.stream({ contents: [] })) {
            // The unconfigured provider must not yield.
        }
    }, { code: "AI_SERVICE_NOT_CONFIGURED" });
});

test("Gemini provider returns a safe error for upstream failures", async () => {
    const provider = new GeminiProvider({
        apiKey: "test-api-key",
        fetchImpl: async () => new Response("private provider details", { status: 500 })
    });

    await assert.rejects(async () => {
        for await (const _item of provider.stream({ contents: [] })) {
            // An unsuccessful upstream response must fail before streaming.
        }
    }, { code: "AI_PROVIDER_ERROR" });
});
