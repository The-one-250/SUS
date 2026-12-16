import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const backendTestDirectory = dirname(fileURLToPath(import.meta.url));
const workspaceRoot = resolve(backendTestDirectory, "../..");

test("home and profile use the same DIVE backend endpoint configuration", async () => {
    const [home, profile, publicIndex, publicProfile, script] = await Promise.all([
        readFile(resolve(workspaceRoot, "home.html"), "utf8"),
        readFile(resolve(workspaceRoot, "profile.html"), "utf8"),
        readFile(resolve(workspaceRoot, "public/index.html"), "utf8"),
        readFile(resolve(workspaceRoot, "public/profile.html"), "utf8"),
        readFile(resolve(workspaceRoot, "script.js"), "utf8")
    ]);

    const homeMeta = home.match(/<meta name="dive-assistant-endpoint" content="([^"]*)"/)?.[1];
    const profileMeta = profile.match(/<meta name="dive-assistant-endpoint" content="([^"]*)"/)?.[1];

    assert.ok(homeMeta);
    assert.equal(profileMeta, homeMeta);
    assert.match(publicIndex, /<meta name="dive-assistant-endpoint" content="[^"]+"/);
    assert.match(publicProfile, /<meta name="dive-assistant-endpoint" content="[^"]+"/);
    assert.match(publicProfile, /href="index\.html"/);
    assert.match(script, /function resolveDiveBackendBase\(\)/);
    assert.match(script, /window\.DIVEBackend/);
    assert.doesNotMatch(script, /orange-space-orbit/);
});
