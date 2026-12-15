import { AppError } from "../errors.js";

export function createUploadConcurrencyLimiter(maxConcurrentUploads) {
    let activeUploads = 0;

    return function limitConcurrentUploads(req, res, next) {
        if (!req.is("multipart/form-data")) return next();
        if (activeUploads >= maxConcurrentUploads) {
            res.setHeader("Retry-After", "1");
            return next(new AppError(
                503,
                "UPLOAD_CAPACITY_EXCEEDED",
                "Upload capacity is temporarily full. Try again shortly."
            ));
        }

        activeUploads += 1;
        let released = false;
        const release = () => {
            if (released) return;
            released = true;
            activeUploads -= 1;
            res.off("finish", release);
            res.off("close", release);
        };
        res.once("finish", release);
        res.once("close", release);
        return next();
    };
}
