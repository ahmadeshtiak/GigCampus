// ============================================================
// MODULE 2 / FEATURE 4 (extended): gig browsing helpers.
// Pure functions only (no database access) so the paging, sorting,
// filtering and skill-matching rules can be unit tested offline.
// ============================================================

// Page sizes a student may choose from. Anything else is clamped.
const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 50;

// Sorting choices offered by the browse page. `match` needs the computed
// matchScore field, which the controller adds before sorting.
const SORT_SPECS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  "stipend-high": { stipend: -1, createdAt: -1 },
  "stipend-low": { stipend: 1, createdAt: -1 },
  title: { title: 1 },
  match: { matchScore: -1, createdAt: -1 },
};

const SORT_OPTIONS = Object.keys(SORT_SPECS);

// Converts comma-separated filter values into an array ("Remote,Hybrid" -> ["Remote", "Hybrid"]).
const parseFilters = (value) => {
  if (!value) return [];

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
};

// Escapes special characters before using user input in a regular expression.
const escapeRegex = (value) => {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Reads ?page= and ?limit= and returns safe, usable paging numbers.
const parsePagination = ({ page, limit } = {}) => {
  const parsedPage = Number.parseInt(page, 10);
  const parsedLimit = Number.parseInt(limit, 10);

  const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const safeLimit = Number.isFinite(parsedLimit) && parsedLimit > 0
    ? Math.min(parsedLimit, MAX_LIMIT)
    : DEFAULT_LIMIT;

  return { page: safePage, limit: safeLimit, skip: (safePage - 1) * safeLimit };
};

// Reads ?sort= and returns a MongoDB sort document (always with an _id
// tiebreaker so pages never repeat or skip a gig).
const parseSort = (sort) => {
  const key = typeof sort === "string" && SORT_SPECS[sort] ? sort : "newest";
  const spec = { ...SORT_SPECS[key] };

  if (!("_id" in spec)) spec._id = -1;

  return { sortKey: key, sortSpec: spec };
};

// Reads "true"/"false"/"1"/"0" style query flags.
const parseBoolean = (value, fallback = false) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;

  return ["true", "1", "yes", "on"].includes(String(value).toLowerCase());
};

// Builds the MongoDB query for the browse page from the request query string.
// Returns { filters } on success or { error } when a number is invalid.
const buildGigFilters = (query = {}) => {
  const {
    keywords,
    skills,
    jobType,
    workMode,
    experienceLevel,
    category,
    minStipend,
    maxStipend,
    location,
    excludeApplied = false,
  } = query;

  // Students only ever browse open gigs.
  const filters = { status: "open" };

  // Free-text search across the fields a student can actually read.
  const search = keywords && keywords.trim();
  if (search) {
    const keywordRegex = new RegExp(escapeRegex(search.trim()), "i");
    filters.$or = [
      { title: keywordRegex },
      { shortDescription: keywordRegex },
      { description: keywordRegex },
      { companyName: keywordRegex },
      { location: keywordRegex },
      { skills: keywordRegex },
      { tags: keywordRegex },
    ];
  }

  // Any-of filters (a gig matching one selected value is included).
  const anyOf = (field, raw) => {
    const values = parseFilters(raw);
    if (values.length === 0) return;

    filters[field] = { $in: values.map((value) => new RegExp(`^${escapeRegex(value)}$`, "i")) };
  };

  anyOf("skills", skills);
  anyOf("jobType", jobType);
  anyOf("workMode", workMode);
  anyOf("experienceLevel", experienceLevel);
  anyOf("category", category);

  // Stipend range (only Fixed gigs store a stipend value).
  const stipend = {};
  if (minStipend !== undefined && minStipend !== null && minStipend !== "") {
    const minimum = Number(minStipend);
    if (!Number.isFinite(minimum) || minimum < 0) {
      return { error: "Minimum stipend must be a valid non-negative number." };
    }
    stipend.$gte = minimum;
  }
  if (maxStipend !== undefined && maxStipend !== null && maxStipend !== "") {
    const maximum = Number(maxStipend);
    if (!Number.isFinite(maximum) || maximum < 0) {
      return { error: "Maximum stipend must be a valid non-negative number." };
    }
    stipend.$lte = maximum;
  }
  if (Object.keys(stipend).length > 0) filters.stipend = stipend;

  // Location is a partial match, because employers write "Dhaka" or "Dhaka, Bangladesh".
  if (location && location.trim()) {
    filters.location = new RegExp(escapeRegex(location.trim()), "i");
  }

  return { filters, excludeApplied: parseBoolean(excludeApplied) };
};

// Removes everything except letters and digits so "Node.js" and "node js" compare equal.
const normalizeSkill = (skill) => String(skill || "").toLowerCase().replace(/[^a-z0-9]/g, "");

// De-duplicates a list of skills and drops blanks.
const cleanSkills = (skills = []) => {
  const seen = new Set();
  const output = [];

  for (const raw of skills) {
    if (typeof raw !== "string") continue;

    const trimmed = raw.trim();
    const key = normalizeSkill(trimmed);
    if (!key || seen.has(key)) continue;

    seen.add(key);
    output.push(trimmed);
  }

  return output;
};

// Scores one gig against the student's skills.
// matchScore = percentage of the gig's required skills the student already has.
// A gig that lists no skills scores 0 (nothing to match against).
const scoreSkillMatch = (requiredSkills = [], studentSkills = []) => {
  const studentKeys = new Set(studentSkills.map(normalizeSkill));
  const required = requiredSkills.filter((skill) => typeof skill === "string" && skill.trim());

  const matchedSkills = required.filter((skill) => studentKeys.has(normalizeSkill(skill)));
  const missingSkills = required.filter((skill) => !studentKeys.has(normalizeSkill(skill)));

  const matchScore = required.length
    ? Math.round((matchedSkills.length / required.length) * 100)
    : 0;

  return { matchScore, matchedSkills, missingSkills };
};

module.exports = {
  DEFAULT_LIMIT,
  MAX_LIMIT,
  SORT_OPTIONS,
  parseFilters,
  escapeRegex,
  parsePagination,
  parseSort,
  parseBoolean,
  buildGigFilters,
  normalizeSkill,
  cleanSkills,
  scoreSkillMatch,
};
