const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "milestone-route-test-secret";

const milestoneRoutes = require("../routes/milestoneRoutes");
const app = express();
app.use(express.json());
app.use("/api/milestones", milestoneRoutes);

let server;
let base;
test.before(async () => {
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const token = (role) => jwt.sign(
  { userId: new mongoose.Types.ObjectId().toString(), role },
  process.env.JWT_SECRET
);
const call = (path, { method = "GET", body, auth } = {}) => fetch(base + path, {
  method,
  headers: {
    "Content-Type": "application/json",
    ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
  },
  body: body ? JSON.stringify(body) : undefined,
});

test("assignment routes enforce student and employer roles", async () => {
  assert.equal((await call("/api/milestones/student")).status, 401);
  assert.equal((await call("/api/milestones/student", { auth: token("employer") })).status, 403);
  assert.equal((await call("/api/milestones/employer", { auth: token("student") })).status, 403);
  assert.equal((await call("/api/milestones", {
    method: "POST",
    auth: token("student"),
    body: {},
  })).status, 403);
});

test("assignment inputs reject missing subtasks and invalid task transitions before database access", async () => {
  const employer = token("employer");
  const student = token("student");
  const create = await call("/api/milestones", {
    method: "POST",
    auth: employer,
    body: { applicationId: new mongoose.Types.ObjectId().toString(), subtasks: [] },
  });
  assert.equal(create.status, 400);

  const subtask = await call(`/api/milestones/${new mongoose.Types.ObjectId()}/subtasks/${new mongoose.Types.ObjectId()}`, {
    method: "PATCH",
    auth: student,
    body: { completed: "yes" },
  });
  assert.equal(subtask.status, 400);

  const review = await call(`/api/milestones/${new mongoose.Types.ObjectId()}/status`, {
    method: "PATCH",
    auth: employer,
    body: { status: "Pending" },
  });
  assert.equal(review.status, 400);

  const file = await call("/api/milestones/not-an-id/file", { auth: student });
  assert.equal(file.status, 400);
});
