// Contract test: a gig produced by Feature 3 must be matched by Feature 4's notification service.
// Database and email are stubbed; the matching logic under test is Feature 4's real code.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
process.env.AI_PROVIDER = "mock";

// Stub the email service BEFORE the notification service imports it.
const sent = [];
const emailPath = require.resolve("../services/emailService");
require.cache[emailPath] = {
  id: emailPath, filename: emailPath, loaded: true,
  exports: { sendEmail: async (mail) => { sent.push(mail); return { id: "stub" }; } },
};

const SavedSearch = require("../models/SavedSearch");
const User = require("../models/User");
const Gig = require("../models/Gig");
const { notifyMatchingStudents } = require("../services/savedSearchNotificationService");
const { normalizeCompensation } = require("../utils/gigRules");

const studentId = new mongoose.Types.ObjectId();
const search = (criteria) => ({ userId: studentId, name: "Remote React Internships", criteria, isActive: true, emailAlertsEnabled: true });

User.findOne = () => ({ select: async () => ({ _id: studentId, name: "Sara", email: "sara@example.com" }) });

const feature3Gig = (over = {}) => {
  const gig = new Gig({
    title: "React Developer Intern", companyName: "Acme BD", jobType: "Internship", workMode: "Remote",
    experienceLevel: "Beginner", skills: ["React", "JavaScript"], compensationType: "Fixed", stipend: 8000,
    paymentPeriod: "Monthly", location: "Dhaka, Bangladesh", employerId: new mongoose.Types.ObjectId(),
    description: "Job Overview\nBuild our company website.\n\nKey Responsibilities\n• Build UI", status: "open", ...over,
  });
  normalizeCompensation(gig);
  return gig;
};

test("a matching saved search triggers exactly one email for a Feature 3 gig", async () => {
  sent.length = 0;
  SavedSearch.find = async () => [search({ skills: ["react"], jobTypes: ["internship"], workModes: ["remote"], experienceLevels: ["beginner"], minStipend: 5000, location: "dhaka", keywords: "" })];
  const result = await notifyMatchingStudents(feature3Gig());
  assert.deepEqual([result.emailsSent, result.emailsFailed], [1, 0]);
  assert.match(sent[0].subject, /React Developer Intern/);
});

test("min-stipend filters exclude unpaid gigs (stipend stored as 0)", async () => {
  sent.length = 0;
  SavedSearch.find = async () => [search({ minStipend: 5000 })];
  const result = await notifyMatchingStudents(feature3Gig({ compensationType: "Unpaid" }));
  assert.equal(result.emailsSent, 0);
});

test("non-matching gigs send nothing", async () => {
  sent.length = 0;
  SavedSearch.find = async () => [search({ skills: ["python"] })];
  assert.equal((await notifyMatchingStudents(feature3Gig())).emailsSent, 0);
});
