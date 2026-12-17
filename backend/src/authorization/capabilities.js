import { AppError } from "../errors.js";

export const AI_CAPABILITIES = Object.freeze([
    "chat",
    "voice",
    "vision",
    "documents",
    "research",
    "dataAnalysis",
    "coding",
    "translation",
    "learning",
    "sustainability",
    "projectPlanning",
    "memory"
]);

const knownCapabilities = new Set(AI_CAPABILITIES);
const sensitiveCapabilities = new Set([
    "voice",
    "vision",
    "documents",
    "research",
    "dataAnalysis",
    "memory"
]);
const consentFieldByCapability = Object.freeze({
    voice: "microphone",
    vision: "camera",
    documents: "files",
    research: "internet",
    dataAnalysis: "dataAnalysis",
    memory: "memory"
});
const validConsentFieldsByCapability = Object.freeze({
    voice: new Set(["microphone"]),
    vision: new Set(["camera", "files"]),
    documents: new Set(["files"]),
    research: new Set(["internet"]),
    dataAnalysis: new Set(["dataAnalysis"]),
    memory: new Set(["memory"])
});
const denyByDefault = async () => false;

export function createCapabilityAuthorizer({
    getAdministratorPolicy = denyByDefault,
    getUserConsent = denyByDefault
} = {}) {
    if (typeof getAdministratorPolicy !== "function" || typeof getUserConsent !== "function") {
        throw new TypeError("Capability policy and consent providers must be functions.");
    }

    return async function authorizeCapability({
        uid,
        capability,
        consentCapability
    } = {}) {
        if (typeof uid !== "string" || !uid) {
            throw new AppError(401, "UNAUTHENTICATED", "Verified user identity is required.");
        }
        if (!knownCapabilities.has(capability)) {
            throw new AppError(400, "UNKNOWN_CAPABILITY", "Requested capability is not supported.");
        }

        const policyEnabled = await getAdministratorPolicy({ uid, capability });
        console.info("DIVE policy check:", capability, policyEnabled);
        if (policyEnabled !== true) {
            throw new AppError(
                403,
                "CAPABILITY_DISABLED",
                "This capability is not enabled by server policy."
            );
        }

        if (sensitiveCapabilities.has(capability)) {
            const consentField = consentCapability || consentFieldByCapability[capability];
            const consentGranted = validConsentFieldsByCapability[capability].has(consentField) &&
                await getUserConsent({
                    uid,
                    capability,
                    consentCapability: consentField
                });
            if (consentGranted !== true) {
                throw new AppError(
                    403,
                    "USER_CONSENT_REQUIRED",
                    "User consent is required for this capability."
                );
            }
        }

        return Object.freeze({ uid, capability });
    };
}

export const authorizeCapability = createCapabilityAuthorizer();
