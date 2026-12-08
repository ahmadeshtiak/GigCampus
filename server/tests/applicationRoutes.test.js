const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

// MODULE 2 / FEATURE 1: HTTP and model tests for application tracking and status access rules.
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "application-route-test-secret";

const applicationRoutes = require("../routes/applicationRoutes");

const app = express();
app.use(express.json());
app.use("/api/applications", applicationRoutes);

let server;
let base;
test.before(async () => {
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const token = (role) => jwt.sign(
  { userId: new mongoose.Types.ObjectId().toString(), role },
  "application-route-test-secret"
);
const call = (path, { method = "GET", body, auth } = {}) => fetch(base + path, {
  method,
  headers: {
    "Content-Type": "application/json",
    ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
  },
  body: body ? JSON.stringify(body) : undefined,
});

test("application routes require authentication", async () => {
  assert.equal((await call("/api/applications")).status, 401);
  assert.equal((await call("/api/applications/employer")).status, 401);
  assert.equal((await call("/api/applications", { method: "POST", body: { gigId: "x" } })).status, 401);
});

test("students can only access the student application endpoints", async () => {
  const auth = token("student");
  assert.equal((await call("/api/applications/employer", { auth })).status, 403);
  assert.equal((await call("/api/applications", { method: "POST", auth })).status, 400);
});

test("employers cannot view or submit student applications", async () => {
  const auth = token("employer");
  assert.equal((await call("/api/applications", { auth })).status, 403);
  assert.equal((await call("/api/applications", { method: "POST", body: { gigId: "x" }, auth })).status, 403);
});

test("application status updates reject invalid ids before database access", async () => {
  const res = await call("/api/applications/not-an-id/status", {
    method: "PATCH",
    body: { status: "Hired" },
    auth: token("employer"),
  });
  assert.equal(res.status, 400);

  const invalidStatus = await call(`/api/applications/${new mongoose.Types.ObjectId()}/status`, {
    method: "PATCH",
    body: { status: "In Review" },
    auth: token("employer"),
  });
  assert.equal(invalidStatus.status, 400);

  const missingStatus = await call(`/api/applications/${new mongoose.Types.ObjectId()}/status`, {
    method: "PATCH",
    auth: token("employer"),
  });
  assert.equal(missingStatus.status, 400);
});

test("application model restricts status to the student board columns", async () => {
  const Application = require("../models/Application");
  const studentId = new mongoose.Types.ObjectId();
  const gigId = new mongoose.Types.ObjectId();

  const valid = new Application({ studentId, gigId, status: "Interviewing" });
  assert.equal(await valid.validate().then(() => undefined, (error) => error), undefined);

  const invalid = new Application({ studentId, gigId, status: "In Review" });
  const validationError = await invalid.validate().then(() => null, (error) => error);
  assert.ok(validationError.errors.status);
  assert.ok(Application.schema.indexes().some(([fields, options]) =>
    fields.studentId === 1 && fields.gigId === 1 && options.unique
  ));
});
