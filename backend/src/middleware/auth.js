import { AppError } from "../errors.js";
import { verifyFirebaseIdToken } from "../firebaseAdmin.js";

export function createRequireFirebaseAuth(verifyIdToken = verifyFirebaseIdToken) {
    return async function requireFirebaseAuth(req, _res, next) {
        const authorization = req.get("authorization");
        const match = typeof authorization === "string"
            ? authorization.match(/^Bearer\s+([^\s]+)$/i)
            : null;

        if (!match) {
            return next(new AppError(
                401,
                "UNAUTHENTICATED",
                "A valid Firebase bearer token is required."
            ));
        }

        try {
            const decodedToken = await verifyIdToken(match[1]);
            if (!decodedToken || typeof decodedToken.uid !== "string" || !decodedToken.uid) {
                throw new Error("Verified token did not contain a UID.");
            }

            req.auth = Object.freeze({
                uid: decodedToken.uid,
                email: typeof decodedToken.email === "string" ? decodedToken.email : null,
                emailVerified: decodedToken.email_verified === true
            });
            return next();
        } catch {
            return next(new AppError(
                401,
                "UNAUTHENTICATED",
                "Firebase ID token is invalid, expired, or revoked."
            ));
        }
    };
}
