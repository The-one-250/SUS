import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { WebSocket } from "ws";
import { createLiveSpeechService } from "../src/voice/liveSpeech.js";

function waitForMessage(socket, type) {
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            socket.off("message", onMessage);
            reject(new Error(`Timed out waiting for ${type}.`));
        }, 5_000);
        function onMessage(data) {
            const event = JSON.parse(data.toString());
            if (event.type === "app.error") {
                clearTimeout(timeout);
                socket.off("message", onMessage);
                reject(new Error(event.error?.message || "Voice session failed."));
            } else if (event.type === type) {
                clearTimeout(timeout);
                socket.off("message", onMessage);
                resolve(event);
            }
        }
        socket.on("message", onMessage);
    });
}

test("Voxa live relay speaks DIVE-generated text through the configured live voice", async (t) => {
    const calls = [];
    const commands = [];
    const service = createLiveSpeechService({
        apiKey: "test-provider-key",
        allowedOrigins: ["https://dive.example"],
        connectLiveImpl: async (request, options) => {
            calls.push({ request, options });
            let finish;
            const closed = new Promise((resolve) => { finish = resolve; });
            return {
                send: async (command) => commands.push(command),
                close: async () => finish(),
                async *[Symbol.asyncIterator]() {
                    yield {
                        type: "gateway.session.created",
                        transport: { type: "webrtc", sdp: "test-answer-sdp" }
                    };
                    await closed;
                }
            };
        }
    });
    const server = createServer();
    service.attach(server);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

    const address = server.address();
    const ticket = service.issueTicket("verified-user");
    const socket = new WebSocket(
        `ws://127.0.0.1:${address.port}/api/voice/live?ticket=${encodeURIComponent(ticket)}`,
        { headers: { Origin: "https://dive.example" } }
    );
    t.after(async () => {
        if (socket.readyState !== WebSocket.CLOSED) {
            await new Promise((resolve) => {
                socket.once("close", resolve);
                socket.close();
            });
        }
        await new Promise((resolve) => server.close(resolve));
    });
    await new Promise((resolve, reject) => {
        socket.once("open", resolve);
        socket.once("error", reject);
    });

    const sessionCreated = waitForMessage(socket, "gateway.session.created");
    socket.send(JSON.stringify({ type: "app.start", sdp: "test-offer-sdp" }));
    await sessionCreated;

    const connected = waitForMessage(socket, "app.connected");
    socket.send(JSON.stringify({ type: "app.ready" }));
    await connected;

    const speechQueued = waitForMessage(socket, "app.speech.queued");
    socket.send(JSON.stringify({ type: "app.speak", text: "A DIVE-generated answer." }));
    await speechQueued;

    assert.equal(calls.length, 1);
    assert.equal(calls[0].request.session.model, "openai/gpt-live-1.1");
    assert.equal(calls[0].request.session.audio.output.voice, "marin");
    assert.equal(calls[0].request.transport.sdp, "test-offer-sdp");
    assert.deepEqual(commands.map(({ content }) => content), ["A DIVE-generated answer."]);
});
