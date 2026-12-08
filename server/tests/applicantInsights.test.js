const test = require("node:test");
const assert = require("node:assert/strict");
const { majorFromEducation, pastRatingFor } = require("../utils/applicantInsights");

// MODULE 2 / FEATURE 3: how the dashboard derives "major" and "past rating".

test("major prefers the explicit field, then falls back to the degree text", () => {
  assert.equal(majorFromEducation([{ degree: "BSc in CSE", major: " Computer Science " }]), "Computer Science");
  assert.equal(majorFromEducation([{ degree: "BSc in Electrical Engineering" }]), "Electrical Engineering");
  assert.equal(majorFromEducation([{ degree: "Diploma" }]), "");
  assert.equal(majorFromEducation(undefined), "");
  // An explicit major on a later entry beats a parsed degree on an earlier one.
  assert.equal(majorFromEducation([{ degree: "BSc in Math" }, { major: "Physics" }]), "Physics");
});

test("past rating averages other applications' ratings and excludes the current one", () => {
  const student = "student-1";
  const rows = [
    { _id: "a1", studentId: student, rating: { score: 5 } },
    { _id: "a2", studentId: student, rating: { score: 4 } },
    { _id: "a3", studentId: student, rating: { score: 2 } },
    { _id: "b1", studentId: "student-2", rating: { score: 1 } },
  ];

  assert.deepEqual(pastRatingFor({ _id: "a3", studentId: { _id: student } }, rows), { average: 4.5, count: 2 });
  assert.deepEqual(pastRatingFor({ _id: "new", studentId: student }, rows), { average: 3.7, count: 3 });
  assert.deepEqual(pastRatingFor({ _id: "x", studentId: "student-3" }, rows), { average: null, count: 0 });
  // The only rating belongs to this very application, so there is no *past* rating yet.
  assert.deepEqual(pastRatingFor({ _id: "b1", studentId: "student-2" }, rows), { average: null, count: 0 });
});
