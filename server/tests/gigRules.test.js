// Offline tests (no database): model compatibility, request validation, publish rules, AI service (mock).
const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

process.env.AI_PROVIDER = "mock";
process.env.NODE_ENV = "test";

const Gig = require("../models/Gig");
const { createGigSchema, updateGigSchema } = require("../utils/gigValidation");
const { normalizeCompensation, assertPublishable } = require("../utils/gigRules");
const { enhanceDescription, parseModelJson } = require("../services/aiEnhancer");

const employerId = new mongoose.Types.ObjectId();
const tomorrow = new Date(Date.now() + 86400000);

const validInput = () => ({
  title: "React Developer Intern",
  companyName: "Acme BD",
  description: "Job Overview\nBuild our company website with the team.",
  skills: ["React", "JavaScript"],
  jobType: "Internship",
  workMode: "Remote",
  experienceLevel: "Beginner",
  compensationType: "Fixed",
  stipend: 8000,
  paymentPeriod: "Monthly",
  location: "Dhaka, Bangladesh",
  applicationDeadline: tomorrow,
});

test("existing gigs written by Feature 4 (no Feature 3 fields) are still valid", () => {
  const legacy = new Gig({
    title: "Legacy gig",
    description: "Posted before Feature 3 existed",
    skills: ["React"],
    jobType: "Internship",
    workMode: "Remote",
    experienceLevel: "Beginner",
    stipend: 5000,
    location: "Dhaka",
    employerId,
  });
  assert.equal(legacy.validateSync(), undefined);
  assert.equal(legacy.status, "open"); // original default preserved
  assert.equal(legacy.compensationType, "Fixed");
});

test("location stays a plain string (Feature 4 matches it as text)", () => {
  const gig = new Gig({ ...validInput(), employerId });
  assert.equal(typeof gig.location, "string");
});

test("new statuses are accepted; unknown ones are rejected", () => {
  for (const status of ["draft", "open", "paused", "closed", "filled"]) {
    assert.equal(new Gig({ ...validInput(), employerId, status }).validateSync(), undefined);
  }
  assert.ok(new Gig({ ...validInput(), employerId, status: "archived" }).validateSync().errors.status);
});

test("negotiable / unpaid gigs store stipend 0 and no payment period", () => {
  for (const compensationType of ["Negotiable", "Unpaid"]) {
    const gig = new Gig({ ...validInput(), compensationType, employerId });
    normalizeCompensation(gig);
    assert.equal(gig.stipend, 0);
    assert.equal(gig.paymentPeriod, undefined);
    assert.equal(gig.validateSync(), undefined);
  }
});

test("publish rules: complete gig passes", () => {
  assert.doesNotThrow(() => assertPublishable(validInput()));
});

test("publish rules: reports every missing field with a message", () => {
  assert.throws(
    () => assertPublishable({ ...validInput(), companyName: "", skills: [], applicationDeadline: undefined }),
    (e) => e.status === 422 && ["companyName", "skills", "applicationDeadline"].every((f) => e.errors.some((x) => x.field === f))
  );
});

test("publish rules: on-site needs a location, remote does not; fixed needs stipend + period", () => {
  assert.throws(() => assertPublishable({ ...validInput(), workMode: "On-site", location: "" }), (e) => e.errors.some((x) => x.field === "location"));
  assert.doesNotThrow(() => assertPublishable({ ...validInput(), workMode: "Remote", location: "" }));
  assert.throws(() => assertPublishable({ ...validInput(), stipend: undefined, paymentPeriod: undefined }), (e) => e.errors.length === 2);
  assert.doesNotThrow(() => assertPublishable({ ...validInput(), compensationType: "Unpaid", stipend: 0, paymentPeriod: undefined }));
});

test("publish rules: past deadline is rejected unless the check is skipped (editing a live gig)", () => {
  const past = { ...validInput(), applicationDeadline: new Date(Date.now() - 1000) };
  assert.throws(() => assertPublishable(past), (e) => e.errors.some((x) => x.field === "applicationDeadline"));
  assert.doesNotThrow(() => assertPublishable(past, { checkDeadline: false }));
});

test("request schema: strips protected fields, de-dupes skills, location is a string", () => {
  const parsed = createGigSchema.parse({ ...validInput(), employerId: "attacker", publishedAt: "2020-01-01", skills: ["Excel", "excel", "Word"] });
  assert.equal(parsed.employerId, undefined);
  assert.equal(parsed.publishedAt, undefined);
  assert.deepEqual(parsed.skills, ["Excel", "Word"]);
  assert.equal(parsed.location, "Dhaka, Bangladesh");
  assert.equal(parsed.status, "open");
});

test("request schema: required fields and enums are enforced", () => {
  assert.throws(() => createGigSchema.parse({ ...validInput(), jobType: "Gigging" }));
  assert.throws(() => createGigSchema.parse({ ...validInput(), description: "" }));
});

test("request schema: optional gig cover images require a supported data URL", () => {
  const coverImage = "data:image/png;base64,aGVsbG8=";
  assert.equal(createGigSchema.parse({ ...validInput(), coverImage }).coverImage, coverImage);
  assert.throws(() => createGigSchema.parse({ ...validInput(), coverImage: "https://example.com/image.png" }));
});

test("update schema: status cannot be edited and omitted fields stay untouched", () => {
  assert.deepEqual(updateGigSchema.parse({ stipend: 9000, status: "closed" }), { stipend: 9000 });
});

test("AI enhancer (mock): structured sections only, never structured gig fields", async () => {
  const out = await enhanceDescription({
    title: "Frontend Developer Intern",
    roleSummary: "We need a frontend developer intern who knows HTML, CSS and JavaScript.",
    skills: ["HTML & CSS", "JavaScript"],
    additionalInstructions: "",
  });
  assert.equal(out.provider, "mock");
  assert.ok(out.jobOverview && out.shortDescription && out.whatYouWillGain);
  assert.ok(out.keyResponsibilities.length >= 2);
  for (const forbidden of ["skills", "stipend", "jobType", "workMode", "employerId", "applicationDeadline"]) {
    assert.equal(forbidden in out, false);
  }
});

test("AI output parser handles code fences and bullet characters, rejects junk", () => {
  const good = "```json\n" + JSON.stringify({
    jobOverview: "We are hiring a motivated intern.",
    keyResponsibilities: ["• Build UI", "- Fix bugs"],
    requiredQualifications: ["1. Basic HTML"],
    whatYouWillGain: "Hands-on experience with real projects.",
    shortDescription: "Frontend internship for students.",
  }) + "\n```";
  const parsed = parseModelJson(good);
  assert.deepEqual(parsed.keyResponsibilities, ["Build UI", "Fix bugs"]);
  assert.throws(() => parseModelJson("not json"));
  assert.throws(() => parseModelJson('{"jobOverview":"x"}'));
});
