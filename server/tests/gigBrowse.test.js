// Offline tests (no database) for the Explore gigs browse rules:
// paging, sorting, filtering and skill matching.
const test = require("node:test");
const assert = require("node:assert/strict");

process.env.NODE_ENV = "test";

const {
  DEFAULT_LIMIT,
  MAX_LIMIT,
  SORT_OPTIONS,
  parseFilters,
  parsePagination,
  parseSort,
  parseBoolean,
  buildGigFilters,
  cleanSkills,
  scoreSkillMatch,
} = require("../utils/gigBrowse");
const { sortGigs } = require("../controllers/gigController");

test("parsePagination defaults to page 1 and the standard page size", () => {
  assert.deepEqual(parsePagination({}), { page: 1, limit: DEFAULT_LIMIT, skip: 0 });
  assert.deepEqual(parsePagination({ page: "", limit: "" }), { page: 1, limit: DEFAULT_LIMIT, skip: 0 });
});

test("parsePagination computes skip and clamps bad values", () => {
  assert.deepEqual(parsePagination({ page: "3", limit: "12" }), { page: 3, limit: 12, skip: 24 });
  assert.equal(parsePagination({ page: "0" }).page, 1);
  assert.equal(parsePagination({ page: "-4" }).page, 1);
  assert.equal(parsePagination({ page: "abc" }).page, 1);
  assert.equal(parsePagination({ limit: "999" }).limit, MAX_LIMIT);
  assert.equal(parsePagination({ limit: "0" }).limit, DEFAULT_LIMIT);
});

test("parseSort falls back to newest and always breaks ties on _id", () => {
  const newest = parseSort(undefined);
  assert.equal(newest.sortKey, "newest");
  assert.deepEqual(newest.sortSpec, { createdAt: -1, _id: -1 });

  const match = parseSort("match");
  assert.equal(match.sortKey, "match");
  assert.deepEqual(match.sortSpec, { matchScore: -1, createdAt: -1, _id: -1 });

  assert.equal(parseSort("bogus").sortKey, "newest");
  for (const key of SORT_OPTIONS) {
    assert.ok(parseSort(key).sortSpec._id, `${key} sort needs an _id tiebreaker for stable paging`);
  }
});

test("parseBoolean understands the usual query flag spellings", () => {
  assert.equal(parseBoolean("true"), true);
  assert.equal(parseBoolean("1"), true);
  assert.equal(parseBoolean("false"), false);
  assert.equal(parseBoolean(undefined, true), true);
  assert.equal(parseBoolean("", true), true);
});

test("parseFilters splits comma lists and drops blanks", () => {
  assert.deepEqual(parseFilters("Remote, Hybrid ,,"), ["Remote", "Hybrid"]);
  assert.deepEqual(parseFilters(""), []);
  assert.deepEqual(parseFilters(undefined), []);
});

test("buildGigFilters only ever returns open gigs", () => {
  const { filters } = buildGigFilters({});
  assert.equal(filters.status, "open");
  assert.equal(filters.$or, undefined);
});

test("buildGigFilters escapes keywords and searches the readable fields", () => {
  const { filters } = buildGigFilters({ keywords: "React (remote)*" });
  assert.equal(filters.$or.length, 7);
  const titleRule = filters.$or[0].title;
  assert.ok(titleRule instanceof RegExp);
  assert.equal(titleRule.test("React (remote)* internship"), true);
  assert.equal(titleRule.test("Angular internship"), false);
});

test("buildGigFilters applies any-of filters and a stipend range", () => {
  const { filters } = buildGigFilters({
    jobType: "Internship,Part-time",
    workMode: "Remote",
    minStipend: "5000",
    maxStipend: "20000",
    location: "Dhaka",
  });

  assert.equal(filters.jobType.$in.length, 2);
  assert.equal(filters.jobType.$in[0].test("internship"), true);
  assert.equal(filters.jobType.$in[0].test("Internships"), false, "job type match is exact, not a prefix");
  assert.equal(filters.workMode.$in[0].test("remote"), true);
  assert.deepEqual(filters.stipend, { $gte: 5000, $lte: 20000 });
  assert.equal(filters.location.test("Dhaka, Bangladesh"), true);
});

test("buildGigFilters rejects a negative or non-numeric stipend", () => {
  assert.match(buildGigFilters({ minStipend: "-5" }).error, /non-negative/);
  assert.match(buildGigFilters({ maxStipend: "lots" }).error, /non-negative/);
});

test("cleanSkills trims, de-duplicates and drops blanks", () => {
  assert.deepEqual(cleanSkills(["React", " react ", "", "Node.js", null, 42]), ["React", "Node.js"]);
});

test("scoreSkillMatch reports a percentage plus matched and missing skills", () => {
  const result = scoreSkillMatch(["React", "Node.js", "Figma"], ["react", "figma", "Python"]);

  assert.equal(result.matchScore, 67);
  assert.deepEqual(result.matchedSkills, ["React", "Figma"]);
  assert.deepEqual(result.missingSkills, ["Node.js"]);
});

test("scoreSkillMatch ignores punctuation and case differences", () => {
  const result = scoreSkillMatch(["Node.js"], ["node js"]);
  assert.equal(result.matchScore, 100);
});

test("scoreSkillMatch scores a gig with no listed skills as 0", () => {
  assert.equal(scoreSkillMatch([], ["React"]).matchScore, 0);
});

test("scoreSkillMatch with no student skills still returns the requirement list", () => {
  const result = scoreSkillMatch(["React"], []);
  assert.equal(result.matchScore, 0);
  assert.deepEqual(result.missingSkills, ["React"]);
});

test("sortGigs orders scored gigs by match, stipend, title and date", () => {
  const gigs = [
    { title: "Beta", stipend: 5000, matchScore: 40, createdAt: "2024-01-02T00:00:00.000Z" },
    { title: "Alpha", stipend: 12000, matchScore: 90, createdAt: "2024-01-03T00:00:00.000Z" },
    { title: "Gamma", stipend: 8000, matchScore: 0, createdAt: "2024-01-01T00:00:00.000Z" },
  ];

  assert.deepEqual(sortGigs(gigs, "match").map((gig) => gig.title), ["Alpha", "Beta", "Gamma"]);
  assert.deepEqual(sortGigs(gigs, "stipend-high").map((gig) => gig.title), ["Alpha", "Gamma", "Beta"]);
  assert.deepEqual(sortGigs(gigs, "stipend-low").map((gig) => gig.title), ["Beta", "Gamma", "Alpha"]);
  assert.deepEqual(sortGigs(gigs, "title").map((gig) => gig.title), ["Alpha", "Beta", "Gamma"]);
  assert.deepEqual(sortGigs(gigs, "newest").map((gig) => gig.title), ["Alpha", "Beta", "Gamma"]);
  assert.deepEqual(sortGigs(gigs, "oldest").map((gig) => gig.title), ["Gamma", "Beta", "Alpha"]);

  // The original array must not be mutated.
  assert.equal(gigs[0].title, "Beta");
});
