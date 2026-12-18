// MODULE 2 / FEATURE 3: Pure filtering and grouping logic for the employer hiring dashboard.
// Kept free of React so it can be unit tested (see server/tests/applicantFilters.test.js).

// Keep these aligned with APPLICATION_STATUSES in server/models/Application.js.
export const STATUSES = ["Applied", "Shortlisted", "Interviewing", "Hired", "Rejected"];

export const SORT_OPTIONS = [
  { value: "ats", label: "ATS match: highest" },
  { value: "rating", label: "Past rating: highest" },
  { value: "newest", label: "Applied: newest" },
  { value: "oldest", label: "Applied: oldest" },
  { value: "name", label: "Student name: A–Z" },
];

export const EMPTY_FILTERS = { search: "", major: "", rating: "any", from: "", to: "" };

export const RATING_OPTIONS = [
  { value: "any", label: "Any past rating" },
  { value: "4", label: "4.0 and above" },
  { value: "3", label: "3.0 and above" },
  { value: "2", label: "2.0 and above" },
  { value: "unrated", label: "No past ratings" },
];

const normalize = (value) => (value || "").trim().toLowerCase();

// "2026-12-08" in the viewer's own time zone, the same day the card's date label shows.
function localDayKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Distinct majors for the dropdown. "Computer Science" and "computer science " count as one.
export function getMajorOptions(applications) {
  const seen = new Map();
  for (const application of applications) {
    const major = (application.major || "").trim();
    if (major && !seen.has(normalize(major))) seen.set(normalize(major), major);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

export function matchesFilters(application, filters) {
  const search = normalize(filters.search);
  if (search) {
    const haystack = [application.studentId?.name, application.studentId?.email, application.gigId?.title]
      .map(normalize)
      .join(" ");
    if (!haystack.includes(search)) return false;
  }

  if (filters.major && normalize(application.major) !== normalize(filters.major)) return false;

  if (filters.rating !== "any") {
    const { average, count } = application.pastRating || { average: null, count: 0 };
    if (filters.rating === "unrated") {
      if (count > 0) return false;
    } else if (!(count > 0 && average >= Number(filters.rating))) {
      return false;
    }
  }

  // Compare whole days so "to" includes everyone who applied on that date.
  if (filters.from || filters.to) {
    const day = localDayKey(application.createdAt);
    if (!day) return false;
    if (filters.from && day < filters.from) return false;
    if (filters.to && day > filters.to) return false;
  }

  return true;
}

export const filterApplications = (applications, filters) =>
  applications.filter((application) => matchesFilters(application, filters));

export function sortApplications(applications, sortBy = "newest") {
  const dateValue = (application) => new Date(application.createdAt || 0).getTime() || 0;
  const sorted = [...applications];
  sorted.sort((a, b) => {
    if (sortBy === "ats") {
      const scoreA = Number.isFinite(a.matchScore) ? a.matchScore : -1;
      const scoreB = Number.isFinite(b.matchScore) ? b.matchScore : -1;
      return scoreB - scoreA || dateValue(b) - dateValue(a);
    }
    if (sortBy === "rating") {
      const ratingA = a.pastRating?.count > 0 ? a.pastRating.average : -1;
      const ratingB = b.pastRating?.count > 0 ? b.pastRating.average : -1;
      return ratingB - ratingA || dateValue(b) - dateValue(a);
    }
    if (sortBy === "oldest") return dateValue(a) - dateValue(b);
    if (sortBy === "name") {
      const nameA = a.studentId?.name || "";
      const nameB = b.studentId?.name || "";
      return nameA.localeCompare(nameB) || dateValue(b) - dateValue(a);
    }
    return dateValue(b) - dateValue(a);
  });
  return sorted;
}

export const hasActiveFilters = (filters) =>
  Object.keys(EMPTY_FILTERS).some((key) => filters[key] !== EMPTY_FILTERS[key]);

// One array per hiring stage, newest application first. Unknown statuses are ignored.
export function groupByStatus(applications, statuses = STATUSES) {
  const groups = Object.fromEntries(statuses.map((status) => [status, []]));
  for (const application of applications) {
    if (groups[application.status]) groups[application.status].push(application);
  }
  for (const status of statuses) {
    groups[status].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
  return groups;
}
