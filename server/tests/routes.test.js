// HTTP-level tests on Express 5 + the repo's real authMiddleware (no database needed for these paths).
const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.AI_PROVIDER = "mock";
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret";
process.env.RESEND_API_KEY = process.env.RESEND_API_KEY || "re_test_key"; // emailService.js builds a Resend client on import

const gigRoutes = require("../routes/gigRoutes");

const app = express();
app.use(express.json());
app.use("/api/gigs", gigRoutes);

let server;
let base;
test.before(async () => {
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const token = (role) => jwt.sign({ userId: new mongoose.Types.ObjectId().toString(), role }, "test-secret");
const call = (path, { method = "GET", body, auth } = {}) =>
  fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });

const enhanceBody = { title: "Frontend Developer Intern", roleSummary: "We need an intern who knows HTML, CSS and JavaScript.", skills: ["JavaScript"] };

test("every gig route requires login", async () => {
  assert.equal((await call("/api/gigs/enhance-description", { method: "POST", body: enhanceBody })).status, 401);
  assert.equal((await call("/api/gigs/employer")).status, 401);
});

test("students cannot use employer endpoints", async () => {
  const auth = token("student");
  assert.equal((await call("/api/gigs/enhance-description", { method: "POST", body: enhanceBody, auth })).status, 403);
  assert.equal((await call("/api/gigs", { method: "POST", body: {}, auth })).status, 403);
  assert.equal((await call("/api/gigs/employer", { auth })).status, 403);
});

test("employers can enhance a description", async () => {
  const res = await call("/api/gigs/enhance-description", { method: "POST", body: enhanceBody, auth: token("employer") });
  assert.equal(res.status, 200);
  const { enhancement } = await res.json();
  assert.ok(enhancement.jobOverview && enhancement.keyResponsibilities.length >= 2);
});

test("validation errors return 422 with field messages", async () => {
  const res = await call("/api/gigs/enhance-description", { method: "POST", body: { title: "x", roleSummary: "short" }, auth: token("employer") });
  assert.equal(res.status, 422);
  assert.ok((await res.json()).errors.length >= 2);
});

test("publishing an incomplete gig is rejected before touching the database", async () => {
  const body = {
    title: "No skills gig", description: "A long enough description for this gig.",
    jobType: "Internship", workMode: "Remote", experienceLevel: "Beginner",
    compensationType: "Fixed", stipend: 5000, paymentPeriod: "Monthly", status: "open",
  };
  const res = await call("/api/gigs", { method: "POST", body, auth: token("employer") });
  assert.equal(res.status, 422);
  const { errors } = await res.json();
  assert.ok(errors.some((e) => e.field === "skills") && errors.some((e) => e.field === "companyName"));
});

test("invalid gig id is a 400", async () => {
  const res = await call("/api/gigs/not-an-id/status", { method: "PATCH", body: { status: "open" }, auth: token("employer") });
  assert.equal(res.status, 400);
});
