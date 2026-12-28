// Offline tests (no database) for the freemium business model added in M1.2, M1.3 and M2.2:
// role-aware tiers, free-tier limits, keyword-only ATS for free accounts and the gates.
const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";

const {
  FREE_LIMITS,
  PRO_FEATURES,
  SME_PRO_FEATURES,
  planCatalogue,
  allPlans,
  paidPlan,
} = require("../constants/billing");
const { planState, hasFeature, activatePro } = require("../utils/subscription");
const { keywordOverlap, cleanSkillList, normalizeSkill } = require("../services/atsMatchingService");
const { syncPolicy } = require("../controllers/githubController");
const { startOfMonth, quotaError } = require("../utils/gigQuota");
const Application = require("../models/Application");
const User = require("../models/User");

const activePaid = (role) => ({
  role,
  subscription: {
    plan: "pro",
    status: "active",
    billingCycle: "monthly",
    startedAt: new Date(Date.now() - 86400000),
    currentPeriodEnd: new Date(Date.now() + 86400000),
  },
});

const freeAccount = (role) => ({ role, subscription: { plan: "free", status: "none" } });

// ---- Plan resolution per role -------------------------------------------------------------
test("students and employers get different paid tiers from the same stored plan value", () => {
  const student = planState(activePaid("student"));
  const employer = planState(activePaid("employer"));

  assert.equal(student.plan, "pro");
  assert.equal(student.tierName, "Student Pro");
  assert.equal(employer.plan, "pro");
  assert.equal(employer.tierName, "SME Pro");
});

test("an expired subscription falls back to the free tier for either role", () => {
  const expired = (role) => planState({
    role,
    subscription: { plan: "pro", status: "active", currentPeriodEnd: new Date(Date.now() - 86400000) },
  });

  assert.equal(expired("student").plan, "free");
  assert.equal(expired("employer").plan, "free");
  assert.equal(expired("student").status, "expired");
});

test("each tier exposes only its own feature keys", () => {
  const student = planState(activePaid("student"));

  assert.ok(hasFeature({ ...activePaid("student") }, "preapply_match"));
  assert.ok(hasFeature({ ...activePaid("student") }, "github_unlimited"));
  assert.ok(hasFeature({ ...activePaid("employer") }, "ai_jd"));
  assert.ok(hasFeature({ ...activePaid("employer") }, "ats_semantic"));

  // A student plan must not unlock employer features and vice versa.
  assert.equal(student.features.includes("ai_jd"), false);
  assert.equal(planState(activePaid("employer")).features.includes("preapply_match"), false);
});

test("the free tier keeps the documented limits", () => {
  assert.equal(FREE_LIMITS.githubRepos, 2);
  assert.equal(FREE_LIMITS.activeGigPostsPerMonth, 2);

  const freeStudent = planState(freeAccount("student"));
  assert.equal(freeStudent.limits.githubRepos, 2);
  assert.equal(freeStudent.limits.aiSummariesPerDay, 0);

  const freeEmployer = planState(freeAccount("employer"));
  assert.equal(freeEmployer.limits.activeGigPostsPerMonth, 2);
  assert.equal(freeEmployer.limits.jdEnhancementsPerDay, 0);
});

test("the catalogue offers one free and one paid plan per role", () => {
  assert.deepEqual(planCatalogue("student").map((plan) => plan.id), ["free", "pro"]);
  assert.deepEqual(planCatalogue("employer").map((plan) => plan.id), ["sme_free", "sme_pro"]);
  assert.equal(allPlans().length, 4);
  assert.ok(paidPlan("employer").monthlyPrice > 0);
  assert.ok(paidPlan("student").monthlyPrice > 0);
});

test("the paid feature labels are distinct per side of the marketplace", () => {
  assert.ok(Object.keys(PRO_FEATURES).includes("preapply_match"));
  assert.ok(Object.keys(SME_PRO_FEATURES).includes("ai_jd"));
  assert.equal(Object.keys(PRO_FEATURES).includes("ai_jd"), false);
});

test("activatePro still produces an active monthly/annual period", () => {
  const monthly = activatePro(null, { billingCycle: "monthly" });
  const annual = activatePro(null, { billingCycle: "annual" });

  assert.equal(monthly.plan, "pro");
  assert.ok(annual.currentPeriodEnd > monthly.currentPeriodEnd);
});

// ---- M1.2 GitHub policy -------------------------------------------------------------------
test("GitHub sync policy: 2 repos free, unlimited plus badges on Pro", () => {
  const free = syncPolicy(planState(freeAccount("student")));
  assert.equal(free.pro, false);
  assert.equal(free.repoLimit, 2);
  assert.equal(free.autoStats, false);
  assert.equal(free.verifiedBadge, false);

  const pro = syncPolicy(planState(activePaid("student")));
  assert.equal(pro.pro, true);
  assert.equal(pro.repoLimit, null);
  assert.equal(pro.unlimitedRepos, true);
  assert.equal(pro.autoStats, true);
  assert.equal(pro.verifiedBadge, true);
});

// ---- M1.3 gig quota -----------------------------------------------------------------------
test("the monthly quota window starts at the first of the month (UTC)", () => {
  assert.equal(startOfMonth(new Date("2026-03-17T10:00:00Z")).toISOString(), "2026-03-01T00:00:00.000Z");
  assert.equal(startOfMonth(new Date("2026-01-01T00:00:00Z")).toISOString(), "2026-01-01T00:00:00.000Z");
});

test("the quota error is a 402 that names the SME Pro feature", () => {
  const error = quotaError({ limit: 2 });
  assert.equal(error.status, 402);
  assert.match(error.message, /2 published gigs per month/);
  assert.equal(error.fields[0].message, "sme_pro_required");
  assert.equal(error.fields[0].feature, "unlimited_posts");
});

// ---- M2.2 keyword matching ----------------------------------------------------------------
test("keyword overlap counts required skills found in the CV, including project stacks", () => {
  const result = keywordOverlap(
    { skills: ["React", "node.js"], projects: [{ techStack: ["Figma"] }] },
    { skills: ["React", "CSS"], tags: ["Figma", "node js"] }
  );

  assert.equal(result.keywordOverlapCount, 3);
  assert.equal(result.keywordOverlapTotal, 4);
  // Matched skills are reported with the employer's spelling, which is what they read.
  assert.deepEqual(result.matchedSkills.sort(), ["Figma", "React", "node js"].sort());
  assert.deepEqual(result.missingSkills, ["CSS"]);
});

test("keyword overlap is deterministic and needs no AI key", () => {
  const student = { skills: ["Python"] };
  const job = { skills: ["Python", "Django"] };

  const first = keywordOverlap(student, job);
  const second = keywordOverlap(student, job);

  assert.deepEqual(first, second);
  assert.equal(first.overlapRate, 50);
});

test("keyword overlap handles empty inputs without throwing", () => {
  assert.equal(keywordOverlap({}, {}).keywordOverlapTotal, 0);
  assert.equal(keywordOverlap({ skills: [] }, { skills: [] }).overlapRate, 0);
});

test("skill lists are de-duplicated case- and punctuation-insensitively", () => {
  assert.deepEqual(cleanSkillList(["React", " react ", "Node.js", "", "  "]), ["React", "Node.js"]);
  assert.equal(normalizeSkill("Node.js"), "nodejs");
  assert.equal(normalizeSkill("Node js"), "nodejs");
});

// ---- Data model ---------------------------------------------------------------------------
test("applications record which engine produced the match", async () => {
  const base = {
    studentId: new mongoose.Types.ObjectId(),
    gigId: new mongoose.Types.ObjectId(),
  };

  assert.equal(new Application(base).matchEngine, "none");
  await assert.doesNotReject(new Application({ ...base, matchEngine: "keyword", keywordOverlapCount: 2, keywordOverlapTotal: 5 }).validate());
  await assert.doesNotReject(new Application({ ...base, matchEngine: "llm", matchScore: 82, matchSummary: "One. Two." }).validate());
  assert.ok(await new Application({ ...base, matchEngine: "magic" }).validate()
    .then(() => null, (error) => error.errors.matchEngine));
});

test("the GitHub profile schema keeps the Pro badges but never stores a token", async () => {
  const user = new User({ name: "S", email: "s@example.com", password: "password123" });
  user.githubProfile = {
    username: "octocat",
    repoLimit: 2,
    repoCount: 2,
    verifiedCoder: true,
    statsUpdatedAt: new Date(),
  };

  await assert.doesNotReject(user.validate());
  assert.equal(user.githubProfile.verifiedCoder, true);
  // No personal access token field: Pro auto-refresh uses GitHub's public endpoints.
  assert.equal(User.schema.path("githubProfile.accessToken"), undefined);
  assert.equal(User.schema.path("githubProfile.verifiedCoder") !== undefined, true);
});
