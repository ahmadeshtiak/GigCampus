const test = require("node:test");
const assert = require("node:assert/strict");

// MODULE 2 / FEATURE 3: the dashboard's filter and grouping logic is plain ES-module JavaScript
// in the client, so it is loaded here with a dynamic import.
const load = () => import("../../client/src/features/applications/lib/applicantFilters.js");

// Noon UTC keeps the local calendar day the same in every time zone from UTC-11 to UTC+11.
const apps = [
  { _id: "1", status: "Applied", createdAt: "2026-12-01T12:00:00Z", major: "Computer Science", pastRating: { average: 4.5, count: 2 }, studentId: { name: "Ayesha Rahman", email: "ayesha@u.edu" }, gigId: { title: "React Intern" } },
  { _id: "2", status: "Applied", createdAt: "2026-12-05T12:00:00Z", major: "computer science ", pastRating: { average: 2.5, count: 1 }, studentId: { name: "Rafi Khan", email: "rafi@u.edu" }, gigId: { title: "Data Analyst" } },
  { _id: "3", status: "Hired", createdAt: "2026-12-03T12:00:00Z", major: "Electrical Engineering", pastRating: { average: null, count: 0 }, studentId: { name: "Tania Islam", email: "tania@u.edu" }, gigId: { title: "React Intern" } },
  { _id: "4", status: "Mystery", createdAt: "2026-12-04T12:00:00Z", major: "", studentId: {}, gigId: {} },
];
const ids = (list) => list.map((item) => item._id);

test("major filter ignores case and stray spaces, and the option list has no duplicates", async () => {
  const { filterApplications, getMajorOptions, EMPTY_FILTERS } = await load();
  assert.deepEqual(getMajorOptions(apps), ["Computer Science", "Electrical Engineering"]);
  assert.deepEqual(ids(filterApplications(apps, { ...EMPTY_FILTERS, major: "Computer Science" })), ["1", "2"]);
});

test("past rating filter supports thresholds and 'no past ratings'", async () => {
  const { filterApplications, EMPTY_FILTERS } = await load();
  assert.deepEqual(ids(filterApplications(apps, { ...EMPTY_FILTERS, rating: "4" })), ["1"]);
  assert.deepEqual(ids(filterApplications(apps, { ...EMPTY_FILTERS, rating: "2" })), ["1", "2"]);
  assert.deepEqual(ids(filterApplications(apps, { ...EMPTY_FILTERS, rating: "unrated" })), ["3", "4"]);
});

test("application date range includes both end days", async () => {
  const { filterApplications, EMPTY_FILTERS } = await load();
  assert.deepEqual(ids(filterApplications(apps, { ...EMPTY_FILTERS, from: "2026-12-03", to: "2026-12-05" })), ["2", "3", "4"]);
  assert.deepEqual(ids(filterApplications(apps, { ...EMPTY_FILTERS, from: "2026-12-05" })), ["2"]);
  assert.deepEqual(ids(filterApplications(apps, { ...EMPTY_FILTERS, to: "2026-12-01" })), ["1"]);
});

test("filters combine, and search checks name, email and gig title", async () => {
  const { filterApplications, EMPTY_FILTERS, hasActiveFilters } = await load();
  assert.deepEqual(ids(filterApplications(apps, { ...EMPTY_FILTERS, major: "Computer Science", rating: "4", from: "2026-12-01" })), ["1"]);
  assert.deepEqual(ids(filterApplications(apps, { ...EMPTY_FILTERS, search: "react" })), ["1", "3"]);
  assert.deepEqual(ids(filterApplications(apps, { ...EMPTY_FILTERS, search: "RAFI@" })), ["2"]);
  assert.equal(hasActiveFilters(EMPTY_FILTERS), false);
  assert.equal(hasActiveFilters({ ...EMPTY_FILTERS, major: "x" }), true);
});

test("grouping puts each applicant in its stage, newest first, and skips unknown stages", async () => {
  const { groupByStatus, STATUSES } = await load();
  const groups = groupByStatus(apps);
  assert.deepEqual(Object.keys(groups), STATUSES);
  assert.deepEqual(ids(groups.Applied), ["2", "1"]);
  assert.deepEqual(ids(groups.Hired), ["3"]);
  assert.equal(Object.values(groups).flat().some((item) => item._id === "4"), false);
});
