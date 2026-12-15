import assert from "node:assert/strict";
import test from "node:test";
import { createCapabilityAuthorizer } from "../src/authorization/capabilities.js";

test("capabilities are denied by default even when the caller sends permission flags", async () => {
    const authorize = createCapabilityAuthorizer();

    await assert.rejects(
        authorize({
            uid: "verified-user",
            capability: "research",
            permissions: { internet: true }
        }),
        { code: "CAPABILITY_DISABLED" }
    );
});

test("administrator policy and user consent are checked separately", async () => {
    let consentLookups = 0;
    const authorize = createCapabilityAuthorizer({
        getAdministratorPolicy: async () => true,
        getUserConsent: async () => {
            consentLookups += 1;
            return false;
        }
    });

    await assert.rejects(
        authorize({ uid: "verified-user", capability: "vision" }),
        { code: "USER_CONSENT_REQUIRED" }
    );
    assert.equal(consentLookups, 1);
});

test("user consent cannot override a disabled administrator policy", async () => {
    let consentLookups = 0;
    const authorize = createCapabilityAuthorizer({
        getAdministratorPolicy: async () => false,
        getUserConsent: async () => {
            consentLookups += 1;
            return true;
        }
    });

    await assert.rejects(
        authorize({ uid: "verified-user", capability: "documents" }),
        { code: "CAPABILITY_DISABLED" }
    );
    assert.equal(consentLookups, 0);
});

test("capability is authorized only when policy and required consent both allow it", async () => {
    const authorize = createCapabilityAuthorizer({
        getAdministratorPolicy: async () => true,
        getUserConsent: async () => true
    });

    test("voice output can require the saved speaker preference instead of microphone consent", async () => {
        const consentRequirements = [];
        const authorize = createCapabilityAuthorizer({
            getAdministratorPolicy: async () => true,
            getUserConsent: async (requirement) => {
                consentRequirements.push(requirement);
                return requirement.consentCapability === "speaker";
            }
        });

        await authorize({
            uid: "verified-user",
            capability: "voice",
            consentCapability: "speaker"
        });

        assert.deepEqual(consentRequirements, [{
            uid: "verified-user",
            capability: "voice",
            consentCapability: "speaker"
        }]);
    });

    assert.deepEqual(
        await authorize({ uid: "verified-user", capability: "research" }),
        { uid: "verified-user", capability: "research" }
    );
});

test("consent fields cannot be substituted across sensitive capabilities", async () => {
    let consentLookups = 0;
    const authorize = createCapabilityAuthorizer({
        getAdministratorPolicy: async () => true,
        getUserConsent: async () => {
            consentLookups += 1;
            return true;
        }
    });

    await assert.rejects(
        authorize({
            uid: "verified-user",
            capability: "research",
            consentCapability: "camera"
        }),
        { code: "USER_CONSENT_REQUIRED" }
    );
    assert.equal(consentLookups, 0);
});
