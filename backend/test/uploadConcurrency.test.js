import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { createUploadConcurrencyLimiter } from "../src/middleware/uploadConcurrency.js";

function createResponse() {
    const response = new EventEmitter();
    response.setHeader = () => {};
    return response;
}

test("multipart concurrency limit rejects excess work and releases slots on response close", () => {
    const limiter = createUploadConcurrencyLimiter(1);
    const multipartRequest = { is: () => true };
    const firstResponse = createResponse();
    let firstRequestAccepted = false;
    limiter(multipartRequest, firstResponse, () => {
        firstRequestAccepted = true;
    });
    assert.equal(firstRequestAccepted, true);

    let capacityError;
    limiter(multipartRequest, createResponse(), (error) => {
        capacityError = error;
    });
    assert.equal(capacityError.statusCode, 503);
    assert.equal(capacityError.code, "UPLOAD_CAPACITY_EXCEEDED");

    firstResponse.emit("close");
    let nextRequestAccepted = false;
    const nextResponse = createResponse();
    limiter(multipartRequest, nextResponse, () => {
        nextRequestAccepted = true;
    });
    assert.equal(nextRequestAccepted, true);
    nextResponse.emit("finish");
});

test("JSON requests do not consume multipart upload concurrency slots", () => {
    const limiter = createUploadConcurrencyLimiter(1);
    const jsonRequest = { is: () => false };
    let nextCalled = false;

    limiter(jsonRequest, createResponse(), () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, true);
});
