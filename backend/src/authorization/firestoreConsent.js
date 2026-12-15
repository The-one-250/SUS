import { getFirebaseAdminFirestore } from "../firebaseAdmin.js";

const permissionFields = new Set([
    "microphone",
    "speaker",
    "camera",
    "files",
    "internet",
    "memory",
    "dataAnalysis"
]);

export function createFirestoreConsentProvider({
    readUserProfile = async (uid) => {
        const snapshot = await getFirebaseAdminFirestore()
            .collection("users")
            .doc(uid)
            .get();
        return snapshot.exists ? snapshot.data() : null;
    }
} = {}) {
    if (typeof readUserProfile !== "function") {
        throw new TypeError("Firestore consent provider must be a function.");
    }

    return async function getUserConsent({ uid, consentCapability } = {}) {
        if (typeof uid !== "string" || !uid) return false;
        if (!permissionFields.has(consentCapability)) return false;

        const profile = await readUserProfile(uid);
        return profile?.permissionSettings?.[consentCapability] === true;
    };
}
