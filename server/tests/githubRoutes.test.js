const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.JWT_SECRET = "github-route-test-secret";

const User = require("../models/User");
const GitHubService = require("../services/githubService");
const user = {
  _id: new mongoose.Types.ObjectId(),
  githubProfile: undefined,
  save: async function save() {},
};
const profile = {
  username: "octocat",
  repositories: [{ name: "hello-world", url: "https://github.com/octocat/hello-world" }],
  topLanguages: [{ language: "JavaScript", count: 1 }],
  commitHistory: [{ repo: "hello-world", message: "Initial commit", date: new Date("2026-01-01") }],
  lastSyncedAt: new Date("2026-01-02"),
};

User.findById = () => ({
  select: async () => ({ isBanned: false, tokenVersion: 0 }),
  then: (resolve, reject) => Promise.resolve(user).then(resolve, reject),
});
GitHubService.prototype.syncGitHubProfile = async (username, token) => {
  assert.equal(username, "octocat");
  assert.equal(token, "temporary-github-token");
  return profile;
};

const app = express();
app.use(express.json());
app.use("/api/github", require("../routes/githubRoutes"));

let server;
let base;
test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const auth = jwt.sign({ userId: user._id.toString() }, process.env.JWT_SECRET);
const call = (path, { method = "GET", body, authenticated = true } = {}) =>
  fetch(`${base}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(authenticated ? { Authorization: `Bearer ${auth}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

test("GitHub routes require authentication", async () => {
  assert.equal((await call("/api/github/profile", { authenticated: false })).status, 401);
});

test("GitHub sync stores profile data without persisting the access token", async () => {
  const syncResponse = await call("/api/github/sync", {
    method: "POST",
    body: { username: "octocat", token: "temporary-github-token" },
  });
  assert.equal(syncResponse.status, 200);
  const responseBody = await syncResponse.json();
  assert.equal(responseBody.githubProfile.username, "octocat");
  assert.equal(Object.hasOwn(responseBody.githubProfile, "token"), false);
  assert.equal(Object.hasOwn(user.githubProfile, "token"), false);

  const profileResponse = await call("/api/github/profile");
  assert.equal(profileResponse.status, 200);
  const profileBody = await profileResponse.json();
  assert.equal(profileBody.githubProfile.repositories[0].name, "hello-world");
  // Free accounts are held to the 2-repository allowance.
  assert.equal(profileBody.policy.pro, false);
  assert.equal(profileBody.policy.repoLimit, 2);

  const unlinkResponse = await call("/api/github/unlink", { method: "DELETE" });
  assert.equal(unlinkResponse.status, 200);
  assert.equal(user.githubProfile, undefined);
});
