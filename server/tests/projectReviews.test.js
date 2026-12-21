// MODULE 3 / FEATURE 6: two-way ratings + public Trust Score.
// Offline tests: models are stubbed with in-memory stores, no database and no network.
const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "«FREEPI_SECRET:SECRET_23»";
process.env.RESEND_API_KEY = process.env.RESEND_API_KEY || "re_test_key";

const Application = require("../models/Application");
const CV = require("../models/CV");
const Gig = require("../models/Gig");
const LedgerEntry = require("../models/LedgerEntry");
const Payment = require("../models/Payment");
const ProjectReview = require("../models/ProjectReview");
const User = require("../models/User");

const projectReviewRoutes = require("../routes/projectReviewRoutes");
const publicRoutes = require("../routes/publicRoutes");
const {
  summarizeReviews,
  isProjectConcluded,
  toPublicReviews,
  trustLabel,
} = require("../utils/trustScore");

const app = express();
app.use(express.json());
app.use("/api/project-reviews", projectReviewRoutes);
app.use("/api/public", publicRoutes);

let server;
let base;

const studentId = new mongoose.Types.ObjectId();
const employerId = new mongoose.Types.ObjectId();
const applicationId = new mongoose.Types.ObjectId();
const gigId = new mongoose.Types.ObjectId();

const token = (role, id) => jwt.sign({ userId: String(id), role }, process.env.JWT_SECRET);
const call = (path, { method = "GET", body, auth } = {}) => fetch(base + path, {
  method,
  headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});

// ---- in-memory stubs ---------------------------------------------------------------------
let store;
let ratingUpdates;

const matchesQuery = (row, query) => Object.entries(query || {}).every(([key, expected]) => {
  const actual = row[key];
  if (expected && typeof expected === "object" && Array.isArray(expected.$in)) {
    return expected.$in.some((value) => String(value) === String(actual));
  }
  return String(actual) === String(expected);
});

const plainRow = (row) => (row && typeof row.toObject === "function" ? row.toObject() : row);

function reset() {
  store = { reviews: [], payments: [] };
  ratingUpdates = [];

  User.findById = async (id) => store.users[String(id)] || null;
  Application.findById = async (id) => (String(id) === String(applicationId) ? store.application : null);
  Application.updateOne = async (filter, update) => {
    ratingUpdates.push({ filter, update });
    store.application.rating = update.$set?.rating;
    return { acknowledged: true };
  };
  Gig.findById = async (id) => (String(id) === String(gigId) ? store.gig : null);
  Payment.find = async (query) => store.payments.filter((payment) => matchesQuery(payment, query));
  ProjectReview.find = async (query) => store.reviews.filter((review) => matchesQuery(review, query));
  ProjectReview.create = async (doc) => {
    const row = {
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      ...doc,
      toObject() { return { ...row, toObject: undefined }; },
    };
    store.reviews.push(row);
    return row;
  };
  Application.find = async (query) => [store.application].filter((application) => matchesQuery(application, query));
  // Mimics a Mongoose query: awaitable and chainable with .sort().limit().
  const gigCursor = (rows) => {
    const cursor = {
      sort: () => cursor,
      limit: (count) => Promise.resolve(rows.slice(0, count)),
      then: (resolve, reject) => Promise.resolve(rows).then(resolve, reject),
    };
    return cursor;
  };
  Gig.find = (query) => gigCursor([store.gig].filter((gig) => matchesQuery(gig, query)));
  LedgerEntry.distinct = async () => [];
  CV.findOne = async () => store.cv || null;
  User.findById = async (id) => store.users[String(id)] || null;
}

function seedProject({ concluded = true } = {}) {
  store.users = {
    [String(studentId)]: {
      _id: studentId, name: "Sara Rahman", role: "student", university: "BRAC University",
      profile: {}, isBanned: false, createdAt: new Date("2026-01-05"),
    },
    [String(employerId)]: {
      _id: employerId, name: "Karim Ahmed", role: "employer",
      profile: { companyName: "Acme BD", businessAddress: "Gulshan, Dhaka", bio: "We build retail tools." },
      isBanned: false, createdAt: new Date("2025-11-02"),
    },
  };
  store.application = {
    _id: applicationId, studentId, gigId, status: "Hired",
    rating: { score: null, comment: "", ratedAt: null },
  };
  store.gig = {
    _id: gigId, employerId, title: "React Dashboard Sprint", companyName: "Acme BD", status: "filled",
  };
  store.payments = concluded
    ? [
      { _id: new mongoose.Types.ObjectId(), applicationId, status: "Paid", paidAt: new Date("2026-03-01"), amount: 12000 },
      { _id: new mongoose.Types.ObjectId(), applicationId, status: "Paid", paidAt: new Date("2026-03-20"), amount: 8000 },
    ]
    : [
      { _id: new mongoose.Types.ObjectId(), applicationId, status: "Paid", paidAt: new Date("2026-03-01"), amount: 12000 },
      { _id: new mongoose.Types.ObjectId(), applicationId, status: "Sent", amount: 8000 },
    ];
  store.cv = {
    userId: studentId, template: "classic",
    personalInfo: { fullName: "Sara Rahman", email: "sara@example.com", phone: "+8801700000000", location: "Dhaka" },
    education: [{ institution: "BRAC University", degree: "BSc in Computer Science", cgpa: "3.80" }],
    skills: ["React", "Node.js"],
    projects: [{ title: "GigCampus", description: "Campus marketplace" }],
    customSections: [],
  };
  store.reviews = [];
}

test.before(async () => {
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());
test.beforeEach(() => reset());

// ---- Trust Score maths -------------------------------------------------------------------
test("a brand new account has no trust score yet", () => {
  const trust = summarizeReviews([]);
  assert.equal(trust.reviewCount, 0);
  assert.equal(trust.trustScore, 0);
  assert.equal(trust.label, "New");
  assert.equal(trust.trustScore, 0);
});

test("the trust score is smoothed so one review cannot look perfect", () => {
  assert.equal(summarizeReviews([{ score: 5 }]).trustScore, 82);
  assert.equal(summarizeReviews([{ score: 1 }]).trustScore, 62);
  assert.equal(summarizeReviews([{ score: 5 }, { score: 5 }, { score: 5 }, { score: 5 }]).trustScore, 90);
  assert.equal(summarizeReviews([{ score: 4 }]).trustScore, 77);
  assert.equal(summarizeReviews([{ score: 5 }]).averageScore, 5);
  // A perfect raw average still reads "Good", not "Excellent", until there is history.
  assert.equal(trustLabel(summarizeReviews([{ score: 5 }]).trustScore, 1), "Good");
});

test("the summary reports distribution, category averages and recommendation rate", () => {
  const trust = summarizeReviews([
    { score: 5, wouldWorkAgain: true, categories: { communication: 5, quality: 4 } },
    { score: 4, wouldWorkAgain: true, categories: { communication: 3, quality: 5 } },
    { score: 1, wouldWorkAgain: false, categories: { communication: 1 } },
  ]);
  assert.deepEqual(trust.distribution, { 1: 1, 2: 0, 3: 0, 4: 1, 5: 1 });
  assert.equal(trust.reviewCount, 3);
  assert.equal(trust.averageScore, 3.33);
  assert.equal(trust.positiveShare, 67);
  assert.equal(trust.wouldWorkAgainRate, 67);
  assert.equal(trust.categoryAverages.communication, 3);
  assert.equal(trust.categoryAverages.quality, 4.5);
  assert.equal(trust.categoryAverages.timeliness, null);
});

test("a project only counts as concluded once every payment is paid", () => {
  assert.equal(isProjectConcluded([]).concluded, false);
  const open = isProjectConcluded([{ status: "Paid" }, { status: "Sent" }]);
  assert.equal(open.concluded, false);
  assert.match(open.reason, /1 of 2 payment/);
  const done = isProjectConcluded([
    { status: "Paid", paidAt: new Date("2026-03-01") },
    { status: "Paid", paidAt: new Date("2026-03-20") },
  ]);
  assert.equal(done.concluded, true);
  assert.equal(done.completedAt.toISOString().slice(0, 10), "2026-03-20");
});

test("hidden reviews never appear on a public profile", () => {
  const visible = toPublicReviews([
    { _id: "b", score: 4, status: "published", createdAt: new Date("2026-01-02"), authorSnapshot: { displayName: "Acme BD" } },
    { _id: "c", score: 1, status: "hidden", createdAt: new Date("2026-01-03") },
    { _id: "a", score: 5, status: "published", createdAt: new Date("2026-01-01") },
  ]);
  assert.deepEqual(visible.map((review) => review.id), ["b", "a"]);
  assert.equal(visible[0].author.displayName, "Acme BD");
});

// ---- HTTP --------------------------------------------------------------------------------
test("review routes require login and only allow the two parties", async () => {
  seedProject();
  assert.equal((await call("/api/project-reviews/me")).status, 401);

  const outsider = token("student", new mongoose.Types.ObjectId());
  const response = await call(`/api/project-reviews/eligibility/${applicationId}`, { auth: outsider });
  assert.equal(response.status, 403);
});

test("a review is refused while the project is still open", async () => {
  seedProject({ concluded: false });
  const auth = token("employer", employerId);

  const eligibility = await (await call(`/api/project-reviews/eligibility/${applicationId}`, { auth })).json();
  assert.equal(eligibility.concluded, false);
  assert.equal(eligibility.canReview, false);
  assert.match(eligibility.reason, /payment/);

  const response = await call("/api/project-reviews", {
    method: "POST", auth, body: { applicationId: String(applicationId), score: 5, comment: "Great work" },
  });
  assert.equal(response.status, 409);
  assert.match((await response.json()).message, /not released yet/);
});

test("the employer can review the student once every payment is released", async () => {
  seedProject();
  const auth = token("employer", employerId);

  const eligibility = await (await call(`/api/project-reviews/eligibility/${applicationId}`, { auth })).json();
  assert.equal(eligibility.canReview, true);
  assert.equal(eligibility.counterpart.name, "Sara Rahman");
  assert.equal(eligibility.project.title, "React Dashboard Sprint");

  const response = await call("/api/project-reviews", {
    method: "POST",
    auth,
    body: {
      applicationId: String(applicationId),
      score: 5,
      comment: "Delivered the dashboard two days early and documented everything.",
      categories: { communication: 5, quality: 5, timeliness: 4 },
      wouldWorkAgain: true,
    },
  });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.direction, "employer_to_student");
  assert.equal(body.subjectRole, "student");
  assert.equal(body.review.authorSnapshot.displayName, "Acme BD");

  // Module 2 / Feature 3 compatibility: the score is mirrored onto the application.
  assert.equal(ratingUpdates.length, 1);
  assert.equal(ratingUpdates[0].update.$set.rating.score, 5);
  assert.equal(store.application.rating.score, 5);

  // The same party cannot review twice.
  const again = await call("/api/project-reviews", {
    method: "POST", auth, body: { applicationId: String(applicationId), score: 4 },
  });
  assert.equal(again.status, 409);
  assert.match((await again.json()).message, /already reviewed/);
});

test("the student reviews the employer and the company earns a Trust Score", async () => {
  seedProject();
  const response = await call("/api/project-reviews", {
    method: "POST",
    auth: token("student", studentId),
    body: { applicationId: String(applicationId), score: 4, comment: "Clear briefs and paid on time.", wouldWorkAgain: true },
  });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.direction, "student_to_employer");
  assert.equal(body.subjectName, "Acme BD");
  // Only the employer rates the student's application record.
  assert.equal(ratingUpdates.length, 0);

  const publicPage = await (await call(`/api/public/employers/${employerId}`)).json();
  assert.equal(publicPage.employer.companyName, "Acme BD");
  assert.equal(publicPage.trust.reviewCount, 1);
  assert.equal(publicPage.trust.trustScore, 77);
  assert.equal(publicPage.trust.reviews[0].comment, "Clear briefs and paid on time.");
  assert.equal(publicPage.trust.reviews[0].author.displayName, "Sara Rahman");
});

test("invalid scores are rejected before anything is written", async () => {
  seedProject();
  const auth = token("employer", employerId);
  for (const score of [0, 6, 2.5, "5"]) {
    const response = await call("/api/project-reviews", {
      method: "POST", auth, body: { applicationId: String(applicationId), score },
    });
    assert.equal(response.status, 422, `score ${score} should be rejected`);
  }
});

test("the dashboard lists the Trust Score and the projects awaiting my review", async () => {
  seedProject();
  // The student already reviewed the employer, so nothing is pending for them...
  store.reviews.push({
    _id: new mongoose.Types.ObjectId(), applicationId, gigId,
    direction: "student_to_employer", authorId: studentId, authorRole: "student",
    subjectId: employerId, subjectRole: "employer", score: 5, comment: "Loved it",
    status: "published", createdAt: new Date(),
    authorSnapshot: { displayName: "Sara Rahman" }, projectSnapshot: { title: "React Dashboard Sprint" },
  });

  const studentView = await (await call("/api/project-reviews/me", { auth: token("student", studentId) })).json();
  assert.equal(studentView.pending.length, 0);
  assert.equal(studentView.given.length, 1);
  assert.equal(studentView.publicProfilePath, `/campus/students/${studentId}`);

  // ...while the employer still has to review the student.
  const employerView = await (await call("/api/project-reviews/me", { auth: token("employer", employerId) })).json();
  assert.equal(employerView.pending.length, 1);
  assert.equal(employerView.pending[0].counterpart.name, "Sara Rahman");
  assert.equal(String(employerView.pending[0].project.completedAt).slice(0, 10), "2026-03-20");
  assert.equal(employerView.received.length, 1);
  assert.equal(employerView.trust.trustScore, 82);
});

test("the public CV shows the Trust Score but never private contact details", async () => {
  seedProject();
  store.reviews.push({
    _id: new mongoose.Types.ObjectId(), applicationId, gigId,
    direction: "employer_to_student", authorId: employerId, authorRole: "employer",
    subjectId: studentId, subjectRole: "student", score: 5, comment: "Excellent intern",
    status: "published", createdAt: new Date(),
    authorSnapshot: { displayName: "Acme BD" }, projectSnapshot: { title: "React Dashboard Sprint" },
  });

  const response = await call(`/api/public/students/${studentId}`);
  assert.equal(response.status, 200);
  const body = await response.json();
  const serialized = JSON.stringify(body);

  assert.equal(body.student.name, "Sara Rahman");
  assert.equal(body.cv.skills.length, 2);
  assert.equal(body.trust.trustScore, 82);
  assert.equal(body.trust.reviews[0].author.displayName, "Acme BD");
  assert.equal(serialized.includes("sara@example.com"), false);
  assert.equal(serialized.includes("+8801700000000"), false);
  assert.equal(serialized.includes("password"), false);
});

test("public pages validate ids and role, and employers are not exposed as students", async () => {
  seedProject();
  assert.equal((await call("/api/public/students/not-an-id")).status, 400);
  assert.equal((await call(`/api/public/students/${employerId}`)).status, 404);
  assert.equal((await call(`/api/public/employers/${studentId}`)).status, 404);
  assert.equal((await call("/api/public/employers/not-an-id")).status, 400);
});
