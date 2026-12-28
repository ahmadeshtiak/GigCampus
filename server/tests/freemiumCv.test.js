// MODULE 1 / FEATURE 1 (freemium): offline tests for the Student Pro gates.
// No database and no network: models are stubbed and LanguageTool/AI use the mock provider.
const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const axios = require("axios");

process.env.NODE_ENV = "test";
process.env.AI_PROVIDER = "mock";
process.env.JWT_SECRET = "«FREEPI_SECRET:SECRET_13»";
process.env.RESEND_API_KEY = process.env.RESEND_API_KEY || "re_test_key";

const User = require("../models/User");
const CV = require("../models/CV");
const cvRoutes = require("../routes/cvRoutes");
const subscriptionRoutes = require("../routes/subscriptionRoutes");
const { planState, isPro, activatePro, cancelPro } = require("../utils/subscription");
const { templateAccessible, templatesForPlan } = require("../constants/cvTemplates");
const { analyzeTone, applyWeakPhraseRewrites, rewriteText } = require("../services/grammarToneService");
const { refineText, localRefine } = require("../services/aiRewriteService");
const { generateProfileSummary } = require("../services/profileSummaryService");

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use("/api/cv", cvRoutes);
app.use("/api/subscription", subscriptionRoutes);

let server;
let base;
test.before(async () => {
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const userId = () => new mongoose.Types.ObjectId().toString();
const token = (role = "student", id = userId()) => jwt.sign({ userId: id, role }, process.env.JWT_SECRET);
const call = (path, { method = "GET", body, auth } = {}) => fetch(base + path, {
  method,
  headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});

// ---- Stubs -------------------------------------------------------------------------------
const freeSubscription = { plan: "free", status: "none" };
const paidSubscription = () => {
  const now = new Date();
  return activatePro(null, { billingCycle: "monthly", now });
};

const signIn = (subscription) => {
  const account = {
    _id: new mongoose.Types.ObjectId(),
    subscription,
    save: async () => account,
  };
  User.findById = () => ({ select: async () => account });
  return account;
};

const sampleCv = {
  personalInfo: { fullName: "Sara Rahman", summary: "" },
  education: [{ institution: "BRAC University", degree: "BSc in Computer Science", major: "Computer Science", cgpa: "3.80" }],
  skills: ["React", "Node.js", "MongoDB"],
  projects: [{ title: "GigCampus", description: "A campus marketplace for micro-gigs", techStack: ["React"] }],
  customSections: [],
};

// ---- Plan resolution ---------------------------------------------------------------------
test("a missing or free subscription resolves to the free tier", () => {
  const state = planState({});
  assert.equal(state.plan, "free");
  assert.equal(state.active, false);
  assert.equal(state.limits.aiSummariesPerDay, 0);
  assert.equal(isPro({ subscription: freeSubscription }), false);
});

test("an active Student Pro subscription unlocks the premium limits", () => {
  const state = planState({ subscription: paidSubscription() });
  assert.equal(state.plan, "pro");
  assert.equal(state.active, true);
  assert.ok(state.limits.aiSummariesPerDay > 0);
  assert.ok(state.limits.grammarChecksPerDay > 0);
  assert.ok(state.daysLeft > 25 && state.daysLeft <= 30);
});

test("an expired or cancelled subscription falls back to the free tier", () => {
  const expired = activatePro(null, { now: new Date(Date.now() - 90 * 86400000) });
  assert.equal(planState({ subscription: expired }).plan, "free");
  assert.equal(planState({ subscription: expired }).status, "expired");
  assert.equal(planState({ subscription: { ...paidSubscription(), ...cancelPro() } }).plan, "free");
});

test("annual billing grants a full year", () => {
  const annual = planState({ subscription: activatePro(null, { billingCycle: "annual" }) });
  assert.equal(annual.billingCycle, "annual");
  assert.ok(annual.daysLeft > 360);
});

// ---- Template gate -----------------------------------------------------------------------
test("only the classic template is available on the free tier", () => {
  assert.equal(templateAccessible("classic", false), true);
  assert.equal(templateAccessible("modern", false), false);
  assert.equal(templateAccessible("compact", false), false);
  assert.equal(templateAccessible("modern", true), true);
  assert.equal(templateAccessible("does-not-exist", true), false);
  const locked = templatesForPlan(false);
  assert.equal(locked.filter((template) => template.locked).length, 3);
  assert.equal(templatesForPlan(true).filter((template) => template.locked).length, 0);
});

// ---- LanguageTool tone helpers ------------------------------------------------------------
test("tone analysis flags filler, buzzwords and passive voice", () => {
  const { tone, issues } = analyzeTone("I am very passionate about code. My app was built by me in order to help farmers.");
  const types = issues.map((issue) => issue.type);
  assert.ok(types.includes("first person"));
  assert.ok(types.includes("filler"));
  assert.ok(types.includes("buzzword"));
  assert.ok(types.includes("passive"));
  assert.ok(tone.score <= 100 && tone.wordCount > 5);
});

test("the tone rewrite removes weak phrasing without changing facts", () => {
  const { text, changes } = applyWeakPhraseRewrites("I am in order to utilize a lot of tools.");
  assert.equal(/in order to/i.test(text), false);
  assert.equal(/utilize/i.test(text), false);
  assert.equal(/^[A-Z]/.test(text), true);
  assert.ok(changes.length >= 2);
});

test("the grammar check merges LanguageTool matches into a corrected version", async () => {
  const result = await rewriteText("i am a developer with a lot of skills.", {
    poster: async () => ({
      data: {
        matches: [
          { offset: 0, length: 1, message: "Capitalise", shortMessage: "Capitalise", rule: { id: "UPPERCASE" }, replacements: [{ value: "I" }] },
        ],
      },
    }),
  });
  assert.equal(result.languageToolAvailable, true);
  assert.equal(result.changed, true);
  assert.match(result.correctedText, /^I am a developer with many skills\.$/);
  assert.ok(result.tone.label);
});

test("the grammar check still returns a tone report when LanguageTool is unreachable", async () => {
  const result = await rewriteText("My work was built by me and it is very good.", {
    poster: async () => { throw new Error("network down"); },
  });
  assert.equal(result.languageToolAvailable, false);
  assert.equal(result.matches.length, 0);
  assert.ok(result.issues.some((issue) => issue.type === "passive"));
});

// ---- AI rewrite --------------------------------------------------------------------------
test("Refine with AI rewrites a project description with the configured provider", async () => {
  const result = await refineText({ field: "project_description", text: "This project is a very nice dashboard thing" });
  assert.equal(result.fallback, true); // AI_PROVIDER=mock in tests
  assert.match(result.refinedText, /^Built /);
  assert.equal(/very/i.test(result.refinedText), false);
});

test("Refine with AI rejects empty text", async () => {
  await assert.rejects(() => refineText({ field: "summary", text: "  " }), /Add some text/);
});

test("local refine keeps the original facts", () => {
  const result = localRefine({ text: "The app was made in order to track 12 students", field: "project_description" });
  assert.match(result.refinedText, /12 students/);
  assert.equal(/in order to/i.test(result.refinedText), false);
});

// ---- AI summary --------------------------------------------------------------------------
test("the AI profile summary uses the CV facts", async () => {
  const result = await generateProfileSummary({ cv: sampleCv, targetRole: "Frontend Intern" });
  assert.match(result.summary, /BRAC University/);
  assert.match(result.summary, /React/);
  assert.ok(result.keywords.length >= 3);
  assert.ok(result.highlights.length >= 3);
});

test("the AI profile summary refuses an empty CV", async () => {
  await assert.rejects(() => generateProfileSummary({ cv: { personalInfo: {}, education: [], skills: [], projects: [] } }), /education, skills or a project/);
});

// ---- HTTP gates --------------------------------------------------------------------------
test("premium CV endpoints require login", async () => {
  assert.equal((await call("/api/cv/templates")).status, 401);
  assert.equal((await call("/api/cv/grammar-check", { method: "POST", body: { text: "hi" } })).status, 401);
  assert.equal((await call("/api/cv/summary", { method: "POST", body: {} })).status, 401);
  assert.equal((await call("/api/cv/refine", { method: "POST", body: { text: "hi" } })).status, 401);
});

test("free accounts are told to upgrade (402) instead of using Student Pro tools", async () => {
  signIn(freeSubscription);
  const grammar = await call("/api/cv/grammar-check", { method: "POST", auth: token(), body: { text: "some text" } });
  assert.equal(grammar.status, 402);
  assert.match((await grammar.json()).message, /Student Pro/);

  assert.equal((await call("/api/cv/summary", { method: "POST", auth: token(), body: { cv: sampleCv } })).status, 402);
  assert.equal((await call("/api/cv/refine", { method: "POST", auth: token(), body: { text: "some text" } })).status, 402);
});

test("the template list marks premium templates as locked for the free tier", async () => {
  signIn(freeSubscription);
  const response = await call("/api/cv/templates", { auth: token() });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.plan, "free");
  assert.deepEqual(body.templates.filter((template) => template.locked).map((template) => template.id).sort(), ["compact", "executive", "modern"]);
});

test("Student Pro can run the check, refine and summary endpoints", async () => {
  signIn(paidSubscription());
  axios.post = async () => ({ data: { matches: [] } }); // stub the LanguageTool HTTP call

  const grammar = await call("/api/cv/grammar-check", { method: "POST", auth: token(), body: { text: "Built a React dashboard in order to track gigs." } });
  assert.equal(grammar.status, 200);
  const grammarBody = await grammar.json();
  assert.equal(grammarBody.plan, "pro");
  assert.equal(/in order to/i.test(grammarBody.correctedText), false);
  assert.ok(grammarBody.tone.wordCount > 0);

  const refine = await call("/api/cv/refine", {
    method: "POST",
    auth: token(),
    body: { field: "project_description", text: "This project is a very nice dashboard thing" },
  });
  assert.equal(refine.status, 200);
  assert.ok((await refine.json()).refinedText);

  const summary = await call("/api/cv/summary", { method: "POST", auth: token(), body: { cv: sampleCv, targetRole: "Frontend Intern" } });
  assert.equal(summary.status, 200);
  const summaryBody = await summary.json();
  assert.match(summaryBody.summary, /BRAC University/);
  assert.equal(summaryBody.plan, "pro");

  const templates = await call("/api/cv/templates", { auth: token() });
  assert.equal((await templates.json()).templates.filter((template) => template.locked).length, 0);
});

test("saving a premium template on the free tier is refused", async () => {
  signIn(freeSubscription);
  CV.findOneAndUpdate = async () => ({ _id: new mongoose.Types.ObjectId(), template: "classic" });
  const ownId = userId();
  const response = await call("/api/cv", {
    method: "POST",
    auth: token("student", ownId),
    body: { userId: ownId, ...sampleCv, template: "modern" },
  });
  assert.equal(response.status, 402);
  assert.match((await response.json()).message, /Student Pro/);
});

test("the free tier can still save its CV with the classic template", async () => {
  signIn(freeSubscription);
  CV.findOneAndUpdate = async () => ({ _id: new mongoose.Types.ObjectId(), template: "classic" });
  const ownId = userId();
  const response = await call("/api/cv", {
    method: "POST",
    auth: token("student", ownId),
    body: { userId: ownId, ...sampleCv, template: "classic" },
  });
  assert.equal(response.status, 200);
});

test("an unknown template is rejected with a field error", async () => {
  signIn(paidSubscription());
  const ownId = userId();
  const response = await call("/api/cv", {
    method: "POST",
    auth: token("student", ownId),
    body: { userId: ownId, ...sampleCv, template: "holographic" },
  });
  assert.equal(response.status, 422);
});

// ---- Subscription endpoints --------------------------------------------------------------
test("the plan catalogue is public and exposes both marketplace tiers", async () => {
  const response = await call("/api/subscription/plans");
  assert.equal(response.status, 200);
  const body = await response.json();
  // Both sides of the marketplace: students (free/pro) and employers (sme_free/sme_pro).
  assert.deepEqual(body.plans.map((plan) => plan.id), ["free", "pro", "sme_free", "sme_pro"]);
  assert.ok(body.plans[1].monthlyPrice > 0, "Student Pro has a price");
  assert.ok(body.plans[3].monthlyPrice > 0, "SME Pro has a price");

  // ?role= narrows the table to one side.
  const studentOnly = await (await call("/api/subscription/plans?role=student")).json();
  assert.deepEqual(studentOnly.plans.map((plan) => plan.id), ["free", "pro"]);

  const employerOnly = await (await call("/api/subscription/plans?role=employer")).json();
  assert.deepEqual(employerOnly.plans.map((plan) => plan.id), ["sme_free", "sme_pro"]);
});

test("a student can upgrade to Student Pro and cancel again", async () => {
  const account = signIn(freeSubscription);
  const auth = token();

  const upgrade = await call("/api/subscription/upgrade", { method: "POST", auth, body: { billingCycle: "annual" } });
  assert.equal(upgrade.status, 200);
  const upgraded = await upgrade.json();
  assert.equal(upgraded.subscription.plan, "pro");
  assert.equal(upgraded.subscription.billingCycle, "annual");
  assert.equal(upgraded.simulated, true);
  assert.equal(account.subscription.plan, "pro");

  const again = await call("/api/subscription/upgrade", { method: "POST", auth, body: { billingCycle: "annual" } });
  assert.equal((await again.json()).alreadyActive, true);

  const cancel = await call("/api/subscription/cancel", { method: "POST", auth });
  assert.equal(cancel.status, 200);
  assert.equal((await cancel.json()).subscription.plan, "free");
});

test("an invalid billing cycle and cancelling twice are rejected", async () => {
  signIn(freeSubscription);
  const auth = token();
  assert.equal((await call("/api/subscription/upgrade", { method: "POST", auth, body: { billingCycle: "weekly" } })).status, 422);
  assert.equal((await call("/api/subscription/cancel", { method: "POST", auth })).status, 409);
});

// ---- Gemini transport (the same provider/key the Feature 3 AI enhancer uses) --------------
test("Refine with AI and the AI summary use the configured Gemini model", async () => {
  const originalFetch = global.fetch;
  const seen = [];
  process.env.AI_PROVIDER = "gemini";
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.GEMINI_MODEL = "gemini-2.5-flash";

  global.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    seen.push({ url, headers: options.headers, body });
    const prompt = body.contents[0].parts[0].text;
    const payload = prompt.includes("professional summary")
      ? { summary: "Computer science undergraduate at BRAC University who builds React dashboards and Node.js APIs for campus projects.", highlights: ["React and Node.js", "Campus marketplace project", "3.80 CGPA"], keywords: ["React", "Node.js", "MongoDB"] }
      : { refinedText: "Built a gig-tracking dashboard in React.", changes: [{ before: "This project is", after: "Built", reason: "stronger verb" }], notes: "Add a metric." };
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] }) };
  };

  try {
    const refined = await refineText({ field: "project_description", text: "This project is a dashboard" });
    assert.equal(refined.provider, "gemini");
    assert.equal(refined.fallback, false);
    assert.match(refined.refinedText, /^Built /);
    assert.equal(refined.changes.length, 1);

    const summary = await generateProfileSummary({ cv: sampleCv, targetRole: "Frontend Intern" });
    assert.equal(summary.provider, "gemini");
    assert.match(summary.summary, /BRAC University/);
    assert.equal(summary.keywords.length, 3);

    assert.equal(seen.length, 2);
    for (const request of seen) {
      assert.match(request.url, /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-2\.5-flash:generateContent/);
      assert.equal(request.headers["x-goog-api-key"], "test-gemini-key");
      // The prompt must carry the CV facts and stay behind the data-only guard.
      assert.match(request.body.contents[0].parts[0].text, /<cv_data>|<student_text>/);
    }
  } finally {
    global.fetch = originalFetch;
    process.env.AI_PROVIDER = "mock";
    delete process.env.GEMINI_API_KEY;
  }
});

test("a failing AI provider surfaces an honest error instead of a fake result", async () => {
  const originalFetch = global.fetch;
  process.env.AI_PROVIDER = "gemini";
  process.env.GEMINI_API_KEY = "test-gemini-key";
  global.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
  try {
    await assert.rejects(() => refineText({ field: "summary", text: "Some text about my work" }), /AI service could not process/);
  } finally {
    global.fetch = originalFetch;
    process.env.AI_PROVIDER = "mock";
    delete process.env.GEMINI_API_KEY;
  }
});
