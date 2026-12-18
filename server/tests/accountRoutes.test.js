const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
process.env.NODE_ENV = "test";
const cvRoutes = require("../routes/cvRoutes");
const profileRoutes = require("../routes/profileRoutes");
const ledgerRoutes = require("../routes/ledgerRoutes");
const adminRoutes = require("../routes/adminRoutes");
const authRoutes = require("../routes/authRoutes");

process.env.JWT_SECRET = "account-routes-test-secret";
const app = express();
app.use(express.json({ limit: "1mb" }));
app.use("/api/cv", cvRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/ledger", ledgerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/auth", authRoutes);

let server;
let base;
test.before(async () => {
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const userId = () => new mongoose.Types.ObjectId().toString();
const token = (role, id = userId()) => jwt.sign({ userId: id, role }, process.env.JWT_SECRET);
const call = (path, { method = "GET", body, auth } = {}) => fetch(base + path, {
  method,
  headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});

test("private profile and CV routes require authentication", async () => {
  assert.equal((await call("/api/profile")).status, 401);
  assert.equal((await call(`/api/cv/${userId()}`)).status, 401);
  assert.equal((await call("/api/ledger/student")).status, 401);
});

test("CV access is limited to the account in the access token", async () => {
  const ownId = userId();
  const auth = token("student", ownId);
  assert.equal((await call(`/api/cv/${userId()}`, { auth })).status, 403);
  assert.equal((await call("/api/cv/not-an-id", { auth })).status, 400);
  assert.equal((await call("/api/cv", {
    method: "POST",
    auth,
    body: { userId: userId(), personalInfo: {}, education: [], skills: [], projects: [] },
  })).status, 403);
});

test("payment steps enforce student and employer roles before accessing records", async () => {
  assert.equal((await call("/api/ledger/milestones/not-an-id/release", {
    method: "POST",
    auth: token("student"),
  })).status, 403);
  assert.equal((await call("/api/ledger/milestones/not-an-id/release", {
    method: "POST",
    auth: token("employer"),
  })).status, 400);
  assert.equal((await call(`/api/ledger/milestones/${userId()}/release`, {
    method: "POST",
    auth: token("employer"),
  })).status, 409);
  assert.equal((await call("/api/ledger/employer/payments", { auth: token("student") })).status, 403);
  assert.equal((await call("/api/ledger/employer/payments/refresh", { method: "POST", auth: token("student") })).status, 403);
  assert.equal((await call(`/api/ledger/payments/${userId()}/confirm`, {
    method: "PATCH",
    auth: token("employer"),
  })).status, 403);
  assert.equal((await call("/api/ledger/payments/not-an-id/sent", {
    method: "PATCH",
    auth: token("employer"),
    body: { paymentReference: "BANK-123" },
  })).status, 400);
  assert.equal((await call("/api/ledger/payments/not-an-id/complete", {
    method: "PATCH",
    auth: token("employer"),
  })).status, 400);
  assert.equal((await call(`/api/admin/users/${userId()}/ban`, {
    method: "PATCH",
    auth: token("employer"),
    body: { banned: true },
  })).status, 403);
});

test("profile photo data must use a supported image format before persistence", async () => {
  const response = await call("/api/profile", {
    method: "PATCH",
    auth: token("student"),
    body: { profile: { avatarUrl: "javascript:alert(1)" } },
  });
  assert.equal(response.status, 400);
});

test("incomplete payout details are rejected before database access", async () => {
  const response = await call("/api/profile", {
    method: "PATCH",
    auth: token("student"),
    body: { profile: { payoutDetails: { method: "bank", provider: "Example Bank" } } },
  });
  assert.equal(response.status, 400);
});

test("identity uploads reject unsupported documents with a client error", async () => {
  const form = new FormData();
  form.append("documentType", "university_id");
  form.append("document", new Blob(["not an image"], { type: "text/plain" }), "document.txt");
  const response = await fetch(`${base}/api/profile/verification`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token("student")}` },
    body: form,
  });
  assert.equal(response.status, 400);
});

test("phone OTP and Google login fail explicitly when their providers are not configured", async () => {
  delete process.env.TWILIO_ACCOUNT_SID;
  delete process.env.TWILIO_AUTH_TOKEN;
  delete process.env.TWILIO_FROM_NUMBER;
  delete process.env.GOOGLE_CLIENT_ID;
  const phoneResponse = await call("/api/auth/otp/request", {
    method: "POST",
    body: { phone: "+8801712345678", purpose: "register", name: "Test Student", email: "student@example.com", role: "student" },
  });
  assert.equal(phoneResponse.status, 503);
  const googleResponse = await call("/api/auth/google", { method: "POST", body: { credential: "sample-token", role: "student" } });
  assert.equal(googleResponse.status, 503);
});
