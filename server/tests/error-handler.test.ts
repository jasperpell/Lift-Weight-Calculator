import test from "node:test";
import assert from "node:assert";
import type { Request, Response, NextFunction } from "express";
import { errorHandler } from "../error-handler";

type TestEnv = Omit<NodeJS.ProcessEnv, "NODE_ENV"> & { NODE_ENV?: string };

function mockResponse(headersSent = false) {
  let statusCode = 200;
  let body: unknown;

  const res = {
    headersSent,
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      body = payload;
      return this;
    },
  } as unknown as Response;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body,
  };
}

const req = {} as Request;

test("errorHandler returns custom status and message", () => {
  const { res, getStatus, getBody } = mockResponse();
  let nextCalled = false;
  const next = (() => {
    nextCalled = true;
  }) as NextFunction;

  errorHandler({ status: 404, message: "Not found" }, req, res, next);

  assert.strictEqual(getStatus(), 404);
  assert.deepStrictEqual(getBody(), { message: "Not found" });
  assert.strictEqual(nextCalled, false);
});

test("errorHandler redacts 5xx messages in production", () => {
  const testEnv = process.env as TestEnv;
  const originalNodeEnv = testEnv.NODE_ENV;
  testEnv.NODE_ENV = "production";

  try {
    const { res, getStatus, getBody } = mockResponse();
    const next = (() => {}) as NextFunction;

    errorHandler(
      { statusCode: 500, message: "database connection failed" },
      req,
      res,
      next,
    );

    assert.strictEqual(getStatus(), 500);
    assert.deepStrictEqual(getBody(), { message: "Internal Server Error" });
  } finally {
    if (originalNodeEnv === undefined) {
      testEnv.NODE_ENV = undefined;
    } else {
      testEnv.NODE_ENV = originalNodeEnv;
    }
  }
});

test("errorHandler forwards when headers already sent", () => {
  const { res } = mockResponse(true);
  let nextErr: unknown;
  const next = ((err: unknown) => {
    nextErr = err;
  }) as NextFunction;

  const error = { status: 500, message: "too late" };
  errorHandler(error, req, res, next);

  assert.strictEqual(nextErr, error);
});
