import assert from "node:assert/strict";
import test from "node:test";
import {
    createAssistantPlan,
    createGeminiContents
} from "../src/ai/orchestrator.js";

test("server-side request text selects research regardless of the client capability hint", () => {
    const plan = createAssistantPlan({
        message: "Find current research about rooftop solar.",
        capability: "chat",
        source: "chat",
        locale: "en"
    });

    assert.equal(plan.capability, "research");
    assert.equal(plan.workspace, "research");
    assert.equal(plan.useGoogleSearch, true);
    assert.ok(plan.requirements.some(({ capability }) => capability === "research"));
});

test("uploaded image and camera requests require their distinct server consent fields", () => {
    const imageRequest = createAssistantPlan(
        { message: "Describe this image.", source: "chat" },
        { mimetype: "image/png", buffer: Buffer.from("image") }
    );

    assert.equal(imageRequest.capability, "vision");
    assert.ok(imageRequest.requirements.some((requirement) => (
        requirement.capability === "vision" &&
        requirement.consentCapability === "files"
    )));
    assert.deepEqual(imageRequest.requirements[0], {
        capability: "chat"
    });
    assert.deepEqual(imageRequest.requirements[1], {
        capability: "vision",
        consentCapability: "files"
    });

    const cameraRequest = createAssistantPlan(
        { message: "Describe this frame.", source: "camera" },
        { mimetype: "image/jpeg", buffer: Buffer.from("image") }
    );
    assert.ok(cameraRequest.requirements.some((requirement) => (
        requirement.capability === "vision" &&
        requirement.consentCapability === "camera"
    )));
    assert.deepEqual(cameraRequest.requirements[0], {
        capability: "chat"
    });
    assert.deepEqual(cameraRequest.requirements[1], {
        capability: "vision",
        consentCapability: "camera"
    });
});

test("CSV analysis requires both file and data-analysis authorization", () => {
    const plan = createAssistantPlan(
        { message: "Summarize this dataset.", source: "chat" },
        { mimetype: "text/csv", buffer: Buffer.from("year,value\n2024,12") }
    );

    assert.equal(plan.capability, "dataAnalysis");
    assert.deepEqual(plan.requirements, [
        { capability: "chat" },
        { capability: "dataAnalysis" },
        { capability: "documents", consentCapability: "files" }
    ]);
});

test("vision requests without an actual image and unsupported office files fail explicitly", () => {
    assert.throws(
        () => createAssistantPlan({ message: "Analyze this image.", source: "camera" }),
        { code: "VISION_IMAGE_REQUIRED" }
    );
    assert.throws(
        () => createAssistantPlan(
            { message: "Summarize the document.", source: "chat" },
            { mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                buffer: Buffer.from("document") }
        ),
        { code: "UNSUPPORTED_FILE_TYPE" }
    );
});

test("vision instructions treat sampled camera frames as discrete snapshots", () => {
    const plan = createAssistantPlan(
        { message: "Describe this frame.", source: "camera" },
        { mimetype: "image/jpeg", buffer: Buffer.from("image") }
    );

    assert.match(plan.systemInstruction, /separate still snapshots/i);
    assert.match(plan.systemInstruction, /do not infer continuous observation/i);
});

test("conversation history is mapped safely and file content is attached only to the user turn", () => {
    const contents = createGeminiContents({
        message: "Summarize this file.",
        messages: [
            { role: "user", content: "Earlier question" },
            { role: "assistant", content: "Earlier answer" },
            { role: "user", content: "Summarize this file." }
        ]
    }, {
        mimetype: "text/plain",
        buffer: Buffer.from("Document body")
    });

    assert.deepEqual(contents.map(({ role }) => role), ["user", "model", "user"]);
    assert.match(contents[2].parts[1].text, /Document body/);
});
