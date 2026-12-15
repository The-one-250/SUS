(function () {
    "use strict";

    const audio = new Audio();
    audio.autoplay = true;
    let configuration = null;
    let socket = null;
    let peer = null;
    let channel = null;
    let connecting = null;
    let readyPromise = null;
    let resolveReady = null;
    let rejectReady = null;
    let announcedReady = false;
    let callbacks = null;
    let turnText = "";
    let completionTimer = null;
    let idleTimer = null;
    let muted = false;
    let paused = false;

    function send(event) {
        if (socket?.readyState !== WebSocket.OPEN) {
            throw new Error("Voxa voice connection is not available.");
        }
        socket.send(JSON.stringify(event));
    }

    function clearTimers() {
        window.clearTimeout(completionTimer);
        window.clearTimeout(idleTimer);
        completionTimer = null;
        idleTimer = null;
    }

    function finishTurn() {
        if (!callbacks) return;
        const finished = callbacks;
        callbacks = null;
        turnText = "";
        window.clearTimeout(completionTimer);
        completionTimer = null;
        finished.onEnd?.();
        idleTimer = window.setTimeout(close, 30_000);
    }

    function beginTurn() {
        if (!callbacks || callbacks.started) return;
        callbacks.started = true;
        callbacks.onStart?.();
        const estimatedMs = Math.max(5_000, Math.min(90_000, turnText.length / 14 * 1000 + 5_000));
        completionTimer = window.setTimeout(finishTurn, estimatedMs);
    }

    audio.addEventListener("playing", beginTurn);
    audio.addEventListener("error", () => fail("Voxa audio playback failed."));

    function close() {
        clearTimers();
        callbacks = null;
        turnText = "";
        const rejectStartup = rejectReady;
        rejectReady = null;
        resolveReady = null;
        if (rejectStartup) rejectStartup(new Error("Voxa voice session closed."));
        if (socket?.readyState === WebSocket.OPEN) {
            try {
                send({ type: "session.close" });
            } catch (error) {
                console.warn("Could not close the Voxa voice connection.", error);
            }
        }
        socket?.close();
        channel?.close();
        peer?.close();
        audio.pause();
        audio.srcObject = null;
        socket = null;
        channel = null;
        peer = null;
        connecting = null;
        readyPromise = null;
        announcedReady = false;
        paused = false;
    }

    function fail(message) {
        const error = message instanceof Error ? message : new Error(String(message));
        const current = callbacks;
        callbacks = null;
        clearTimers();
        current?.onError?.(error);
        close();
    }

    function receiveEvent(event) {
        if (event.type === "gateway.session.created") {
            if (event.transport?.type !== "webrtc" || typeof event.transport.sdp !== "string") {
                fail("Voxa returned an invalid voice session.");
                return;
            }
            void peer.setRemoteDescription({ type: "answer", sdp: event.transport.sdp })
                .then(activate)
                .catch(() => fail("Voxa voice media negotiation failed."));
            return;
        }
        if (event.type === "app.connected") {
            resolveReady?.();
            resolveReady = null;
            rejectReady = null;
            return;
        }
        if (event.type === "app.error" || event.type === "gateway.error") {
            fail(event.error?.message || "Voxa voice playback failed.");
            return;
        }
        if (event.type === "session.output_transcript.delta") {
            beginTurn();
            window.clearTimeout(completionTimer);
            completionTimer = window.setTimeout(finishTurn, 1_800);
        } else if (
            event.type === "session.output_transcript.done" ||
            event.type === "session.output_transcript.completed" ||
            event.type === "session.output_audio.done" ||
            event.type === "session.response.done" ||
            event.type === "response.done"
        ) {
            window.clearTimeout(completionTimer);
            completionTimer = window.setTimeout(finishTurn, 700);
        } else if (event.type === "session.closed") {
            if (callbacks) fail("Voxa voice session ended before playback completed.");
            close();
        }
    }

    async function gatherCandidates(connection) {
        if (connection.iceGatheringState === "complete") return;
        await new Promise((resolve, reject) => {
            const timeout = window.setTimeout(() => finish(new Error("Voxa voice network setup timed out.")), 10_000);
            function finish(error) {
                window.clearTimeout(timeout);
                connection.removeEventListener("icegatheringstatechange", changed);
                if (error) reject(error);
                else resolve();
            }
            function changed() {
                if (connection.iceGatheringState === "complete") finish();
            }
            connection.addEventListener("icegatheringstatechange", changed);
            changed();
        });
    }

    async function start() {
        if (connecting) return connecting;
        if (!configuration) throw new Error("Voxa voice configuration is unavailable.");
        connecting = (async () => {
            const endpoint = new URL(configuration.getEndpoint());
            const idToken = await configuration.getIdToken();
            const ticketResponse = await fetch(new URL("/api/voice/session", endpoint.origin), {
                method: "POST",
                headers: { Authorization: `Bearer ${idToken}` },
                credentials: "same-origin"
            });
            if (!ticketResponse.ok) {
                const payload = await ticketResponse.json().catch(() => null);
                throw new Error(payload?.error?.message || "Voxa voice is unavailable.");
            }
            const { ticket } = await ticketResponse.json();
            if (typeof ticket !== "string" || !ticket) throw new Error("Voxa returned an invalid voice ticket.");

            const connection = new RTCPeerConnection();
            peer = connection;
            connection.addTransceiver("audio", { direction: "recvonly" });
            channel = connection.createDataChannel("oai-events");
            channel.addEventListener("open", activate);
            channel.addEventListener("message", ({ data }) => {
                try {
                    if (JSON.parse(data).type === "session.started") activate();
                } catch {
                    fail("Voxa returned an invalid voice event.");
                }
            });
            connection.addEventListener("track", ({ track }) => {
                audio.srcObject = new MediaStream([track]);
                audio.muted = muted;
                void audio.play().catch(() => callbacks?.onPlaybackBlocked?.());
            });
            connection.addEventListener("connectionstatechange", () => {
                if (connection.connectionState === "failed") fail("Voxa voice media connection failed.");
                else activate();
            });

            await connection.setLocalDescription(await connection.createOffer());
            await gatherCandidates(connection);
            const sdp = connection.localDescription?.sdp;
            if (!sdp) throw new Error("Voxa voice offer was empty.");

            const wsUrl = new URL("/api/voice/live", endpoint.origin);
            wsUrl.protocol = wsUrl.protocol === "https:" ? "wss:" : "ws:";
            wsUrl.searchParams.set("ticket", ticket);
            socket = new WebSocket(wsUrl);
            readyPromise = new Promise((resolve, reject) => {
                resolveReady = resolve;
                rejectReady = reject;
                window.setTimeout(() => {
                    if (resolveReady) {
                        resolveReady = null;
                        rejectReady = null;
                        reject(new Error("Voxa voice startup timed out."));
                        close();
                    }
                }, 50_000);
            });
            await new Promise((resolve, reject) => {
                socket.addEventListener("open", resolve, { once: true });
                socket.addEventListener("error", () => reject(new Error("Voxa voice connection failed.")), { once: true });
            });
            socket.addEventListener("message", ({ data }) => {
                try {
                    receiveEvent(JSON.parse(data));
                } catch (error) {
                    fail(error instanceof Error ? error : "Voxa returned an invalid voice event.");
                }
            });
            socket.addEventListener("close", () => {
                if (callbacks) fail("Voxa voice connection closed.");
                close();
            }, { once: true });
            send({ type: "app.start", sdp });
        })();
        try {
            await connecting;
        } catch (error) {
            close();
            throw error;
        }
    }

    function activate() {
        if (!peer || !channel || channel.readyState !== "open" ||
            peer.connectionState !== "connected" || !socket || socket.readyState !== WebSocket.OPEN ||
            announcedReady) return;
        if (socket.readyState === WebSocket.OPEN) {
            announcedReady = true;
            try {
                send({ type: "app.ready" });
            } catch (error) {
                fail(error);
            }
        }
    }

    async function speak(text, handlers = {}) {
        window.clearTimeout(idleTimer);
        if (callbacks) throw new Error("Voxa is already speaking.");
        callbacks = { ...handlers, started: false };
        turnText = text;
        try {
            await start();
            if (!callbacks) throw new Error("Voxa voice session ended.");
            await readyPromise;
            send({ type: "app.speak", text });
        } catch (error) {
            fail(error);
            throw error;
        }
    }

    window.DIVEVoxaSpeech = Object.freeze({
        configure(options) {
            configuration = options;
        },
        speak,
        stop: close,
        pause() {
            audio.pause();
            paused = true;
        },
        resume() {
            paused = false;
            return audio.play();
        },
        isPaused: () => paused,
        setMuted(value) {
            muted = value;
            audio.muted = value;
        },
        close
    });

    window.addEventListener("pagehide", close);
})();
