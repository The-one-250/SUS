import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

let adminApp;

export function getFirebaseAdminApp() {
    if (adminApp) return adminApp;

    const existingApp = getApps().find((app) => app.name === "[DEFAULT]");
    if (existingApp) {
        adminApp = existingApp;
        return adminApp;
    }

    const options = { credential: applicationDefault() };
    if (process.env.FIREBASE_PROJECT_ID?.trim()) {
        options.projectId = process.env.FIREBASE_PROJECT_ID.trim();
    }

    adminApp = initializeApp(options);
    return adminApp;
}

export function getFirebaseAdminAuth() {
    return getAuth(getFirebaseAdminApp());
}

export function getFirebaseAdminFirestore() {
    return getFirestore(getFirebaseAdminApp());
}

export async function verifyFirebaseIdToken(idToken) {
    return getFirebaseAdminAuth().verifyIdToken(idToken, true);
}
