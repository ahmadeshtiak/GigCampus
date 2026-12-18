const test = require("node:test");
const assert = require("node:assert/strict");

test("applicant sorting supports ATS, ratings, recency, age, and names", async () => {
  const { sortApplications } = await import("../../client/src/features/applications/lib/applicantFilters.js");
  const applicants = [
    { _id: "name", studentId: { name: "Amina" }, matchScore: null, pastRating: { average: 5, count: 1 }, createdAt: "2026-01-03" },
    { _id: "ats", studentId: { name: "Zara" }, matchScore: 90, pastRating: { average: 3, count: 2 }, createdAt: "2026-01-01" },
    { _id: "rating", studentId: { name: "Mina" }, matchScore: 70, pastRating: { average: 4, count: 1 }, createdAt: "2026-01-02" },
  ];
  assert.deepEqual(sortApplications(applicants, "ats").map(({ _id }) => _id), ["ats", "rating", "name"]);
  assert.deepEqual(sortApplications(applicants, "rating").map(({ _id }) => _id), ["name", "rating", "ats"]);
  assert.deepEqual(sortApplications(applicants, "newest").map(({ _id }) => _id), ["name", "rating", "ats"]);
  assert.deepEqual(sortApplications(applicants, "oldest").map(({ _id }) => _id), ["ats", "rating", "name"]);
  assert.deepEqual(sortApplications(applicants, "name").map(({ _id }) => _id), ["name", "rating", "ats"]);
});
