// MODULE 2 / FEATURE 3: Pure filtering and grouping logic for the employer hiring dashboard.
// Kept free of React so it can be unit tested (see server/tests/applicantFilters.test.js).

// Keep these aligned with APPLICATION_STATUSES in server/models/Application.js.
//M2-F2
//Add a new field 1 m2-f2- Add Minimum ATS Score field - src-features-applic-lib + src-feature-applications-Employerapplications.jsx
//Ats score calculation -atsMatchingService - server -services
// Sort by ATS Score
export const STATUSES = ["Applied", "Shortlisted", "Interviewing", "Hired", "Rejected"]; // Hiring stage columns

// Sort dropdown
//Sort by ats score 1
export const SORT_OPTIONS = [
  { value: "ats", label: "ATS match: highest" }, //copy and past below change highest to lowest and ats to atslowest
  { value: "rating", label: "Past rating: highest" },
  { value: "newest", label: "Applied: newest" },
  { value: "oldest", label: "Applied: oldest" },
  { value: "name", label: "Student name: A–Z" },
];

// Default filter values
export const EMPTY_FILTERS = { search: "", major: "", rating: "any", from: "", to: ""}; //add a new field 1 m2-f2 //add minScore: "", - to do Add Minimum ATS Score field  //add status:"" to add Add Hired Applicants Filter 1 or add applicant filter 1


// Past rating dropdown
export const RATING_OPTIONS = [
  { value: "any", label: "Any past rating" },
  { value: "4", label: "4.0 and above" },
  { value: "3", label: "3.0 and above" },
  { value: "2", label: "2.0 and above" },
  { value: "unrated", label: "No past ratings" },
];

// Case-insensitive text comparison //search
const normalize = (value) => (value || "").trim().toLowerCase();

// Date formatting
// "2026-12-08" in the viewer's own time zone, the same day the card's date label shows.
function localDayKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Major dropdown options
// Distinct majors for the dropdown. "Computer Science" and "computer science " count as one.
export function getMajorOptions(applications) {
  const seen = new Map();
  for (const application of applications) {
    const major = (application.major || "").trim();
    if (major && !seen.has(normalize(major))) seen.set(normalize(major), major);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

// Applicant filtering logic
export function matchesFilters(application, filters) {
  // Search field: name, email or gig
  const search = normalize(filters.search);
  if (search) {
    const haystack = [application.studentId?.name, application.studentId?.email, application.gigId?.title]
      .map(normalize)
      .join(" ");
    if (!haystack.includes(search)) return false;
  }

  // Major filter
  if (filters.major && normalize(application.major) !== normalize(filters.major)) return false;

  // Status filter //status field
  // Add Hired Applicants Filter 2 / add applicant filter 2 
  // if (filters.status && application.status !== filters.status) return false;
  

  // Past rating filter
  if (filters.rating !== "any") {
    const { average, count } = application.pastRating || { average: null, count: 0 };
    if (filters.rating === "unrated") {
      if (count > 0) return false;
    } else if (!(count > 0 && average >= Number(filters.rating))) {
      return false;
    }
  }

  
  // Compare whole days so "to" includes everyone who applied on that date.
  // Applied from and Applied to filters
  if (filters.from || filters.to) {
    const day = localDayKey(application.createdAt);
    if (!day) return false;

    {/* add a new field 3 m2-f2 */}
    {/* Minimum ATS Score filter - Add Minimum ATS Score field*/}
    {/* if (
      filters.minScore !== "" &&
      (!Number.isFinite(application.matchScore) ||
        application.matchScore < Number(filters.minScore))
    ) {
      return false;
  } */}
    
    // Applied from date
    if (filters.from && day < filters.from) return false;
    // Applied to date
    if (filters.to && day > filters.to) return false;
  }

  return true;
}

// Displays matching applicants
export const filterApplications = (applications, filters) =>
  applications.filter((application) => matchesFilters(application, filters));

// Sort dropdown functionality
export function sortApplications(applications, sortBy = "newest") {
  const dateValue = (application) => new Date(application.createdAt || 0).getTime() || 0;
  const sorted = [...applications];
  sorted.sort((a, b) => {
    //sort by ats score highest and lowest
    // ATS match: highest
    if (sortBy === "ats") {
      const scoreA = Number.isFinite(a.matchScore) ? a.matchScore : -1;
      const scoreB = Number.isFinite(b.matchScore) ? b.matchScore : -1;
      return scoreB - scoreA || dateValue(b) - dateValue(a);
    }
    //// ATS match: lowest - sort by ats score
    // ATS match: lowest - copy highest change high to low, ats to 1 variable name atslowest
    

    // Past rating: highest
    if (sortBy === "rating") {
      const ratingA = a.pastRating?.count > 0 ? a.pastRating.average : -1;
      const ratingB = b.pastRating?.count > 0 ? b.pastRating.average : -1;
      return ratingB - ratingA || dateValue(b) - dateValue(a);
    }
    // Applied: oldest
    if (sortBy === "oldest") return dateValue(a) - dateValue(b);
    // Student name: A-Z
    if (sortBy === "name") {
      const nameA = a.studentId?.name || "";
      const nameB = b.studentId?.name || "";
      return nameA.localeCompare(nameB) || dateValue(b) - dateValue(a);
    }
    // Applied: newest
    return dateValue(b) - dateValue(a);
  });
  return sorted;
}

// Clear button visibility
export const hasActiveFilters = (filters) =>
  Object.keys(EMPTY_FILTERS).some((key) => filters[key] !== EMPTY_FILTERS[key]);

// One array per hiring stage, newest application first. Unknown statuses are ignored.
// Groups applicants into hiring stage columns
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
