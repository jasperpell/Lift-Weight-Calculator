import test from "node:test";
import assert from "node:assert";
import { errorHandler } from "./index";
import type { Request, Response } from "express";

test("errorHandler leaks error message in development", () => {
  process.env.NODE_ENV = "development";
  const err = new Error("Secret database error");
  const req = {} as Request;
  let statusSet: number | undefined;
  let jsonSent: any;

  const res = {
    status: (s: number) => {
      statusSet = s;
      return res;
    },
    json: (j: any) => {
      jsonSent = j;
      return res;
    },
    headersSent: false,
  } as unknown as Response;

  const next = () => {};

  errorHandler(err, req, res, next);

  assert.strictEqual(statusSet, 500);
  assert.strictEqual(jsonSent.message, "Secret database error");
});

test("errorHandler does not leak error message in production", () => {
  process.env.NODE_ENV = "production";
  const err = new Error("Secret database error");
  const req = {} as Request;
  let statusSet: number | undefined;
  let jsonSent: any;

  const res = {
    status: (s: number) => {
      statusSet = s;
      return res;
    },
    json: (j: any) => {
      jsonSent = j;
      return res;
    },
    headersSent: false,
  } as unknown as Response;

  const next = () => {};

  errorHandler(err, req, res, next);

  assert.strictEqual(statusSet, 500);
  assert.strictEqual(jsonSent.message, "Internal Server Error");
});

test("errorHandler still returns specific message for 4xx errors in production", () => {
  process.env.NODE_ENV = "production";
  const err = { status: 400, message: "Invalid input" };
  const req = {} as Request;
  let statusSet: number | undefined;
  let jsonSent: any;

  const res = {
    status: (s: number) => {
      statusSet = s;
      return res;
    },
    json: (j: any) => {
      jsonSent = j;
      return res;
    },
    headersSent: false,
  } as unknown as Response;

  const next = () => {};

  errorHandler(err, req, res, next);

  assert.strictEqual(statusSet, 400);
  assert.strictEqual(jsonSent.message, "Invalid input");
});
