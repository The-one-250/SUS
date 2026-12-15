import assert from "node:assert/strict";
import test from "node:test";
import { createFirestoreConsentProvider } from "../src/authorization/firestoreConsent.js";

test("server consent provider reads only the verified user's own permission settings", async () => {
    const requestedUsers = [];
    const getUserConsent = createFirestoreConsentProvider({
        readUserProfile: async (uid) => {
            requestedUsers.push(uid);
            return {
                permissionSettings: {
                    internet: true,
                    microphone: false,
                    speaker: true
                }
            };
        }
    });

    assert.equal(await getUserConsent({
        uid: "verified-uid",
        consentCapability: "internet"
    }), true);
    assert.equal(await getUserConsent({
        uid: "verified-uid",
        consentCapability: "microphone"
    }), false);
    assert.equal(await getUserConsent({
        uid: "verified-uid",
        consentCapability: "speaker"
    }), true);
    assert.deepEqual(requestedUsers, ["verified-uid", "verified-uid", "verified-uid"]);
});

test("unknown consent fields deny without reading a profile", async () => {
    let profileReads = 0;
    const getUserConsent = createFirestoreConsentProvider({
        readUserProfile: async () => {
            profileReads += 1;
            return { permissionSettings: { admin: true } };
        }
    });

    assert.equal(await getUserConsent({
        uid: "verified-uid",
        consentCapability: "admin"
    }), false);
    assert.equal(profileReads, 0);
});
