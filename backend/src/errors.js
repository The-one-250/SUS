export class AppError extends Error {
    constructor(statusCode, code, message, details) {
        super(message);
        this.name = "AppError";
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
    }
}

export function notFoundHandler(_req, _res, next) {
    next(new AppError(404, "NOT_FOUND", "Route not found."));
}

export function errorHandler(error, req, res, next) {
    if (res.headersSent) {
        return next(error);
    }

    let statusCode = 500;
    let code = "INTERNAL_SERVER_ERROR";
    let message = "An unexpected server error occurred.";
    let details;

    if (error instanceof AppError) {
        statusCode = error.statusCode;
        code = error.code;
        message = error.message;
        details = error.details;
    } else if (error?.name === "MulterError") {
        statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        code = error.code === "LIMIT_FILE_SIZE" ? "FILE_TOO_LARGE" : "INVALID_UPLOAD";
        message = error.code === "LIMIT_FILE_SIZE"
            ? "Uploaded file exceeds the allowed size."
            : "Upload could not be accepted.";
    } else if (error?.type === "entity.too.large") {
        statusCode = 413;
        code = "REQUEST_TOO_LARGE";
        message = "Request exceeds the allowed size.";
    } else if (error?.type === "entity.parse.failed" || error instanceof SyntaxError) {
        statusCode = 400;
        code = "INVALID_JSON";
        message = "Request body must contain valid JSON.";
    }

    if (statusCode >= 500 && !(error instanceof AppError)) {
        console.error("Unhandled backend error.", {
            requestId: req.id,
            error: error?.message,
            stack: error?.stack
        });
    }

    const body = {
        error: {
            code,
            message,
            ...(details ? { details } : {})
        },
        requestId: req.id
    };
    return res.status(statusCode).json(body);
}
