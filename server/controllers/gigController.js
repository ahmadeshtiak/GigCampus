const Gig = require("../models/Gig");
const CV = require("../models/CV");
const SavedSearch = require("../models/SavedSearch");
const Application = require("../models/Application");

const { notifyMatchingStudents } = require("../services/savedSearchNotificationService");

const {
  DEFAULT_LIMIT,
  MAX_LIMIT,
  SORT_OPTIONS,
  parsePagination,
  parseSort,
  parseBoolean,
  buildGigFilters,
  cleanSkills,
  scoreSkillMatch,
} = require("../utils/gigBrowse");

// Create a new gig
const createGig = async (req, res) => {
  try {
    // Only authenticated employers can post gigs.
    if (req.user.role !== "employer") {
      return res.status(403).json({
        message: "Only employers can post gigs.",
      });
    }

    const {
      title,
      description,
      skills,
      jobType,
      workMode,
      experienceLevel,
      stipend,
      location,
    } = req.body;

    // Create a new gig using the authenticated employer's ID.
    const gig = await Gig.create({
      title,
      description,
      skills,
      jobType,
      workMode,
      experienceLevel,
      stipend,
      location,
      employerId: req.user.userId,
    });

    //Notify students whose saved searches match the newly posted gig.
    //Email notifications run independently so gig posting is not delayed.
    notifyMatchingStudents(gig);

    res.status(201).json({
      message: "Gig posted successfully.",
      gig,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// ============================================================
// MODULE 2 / FEATURE 4: the student's own skillset.
// Skills come from the CV (skills list + project tech stacks) and from
// the skills a student watches in their saved searches (their interests).
// The result powers the "matches my skills" filter and sorting.
// ============================================================
const getStudentSkillProfile = async (userId) => {
  const [cv, savedSearches] = await Promise.all([
    CV.findOne({ userId }).select("skills projects.techStack").lean(),
    SavedSearch.find({ userId }).select("criteria.skills").lean(),
  ]);

  const cvSkills = cleanSkills(cv?.skills || []);
  const projectSkills = cleanSkills((cv?.projects || []).flatMap((project) => project.techStack || []));
  const interestSkills = cleanSkills((savedSearches || []).flatMap((search) => search.criteria?.skills || []));

  return {
    skills: cleanSkills([...cvSkills, ...projectSkills, ...interestSkills]),
    sources: {
      cvSkills,
      projectSkills,
      savedSearchSkills: interestSkills,
    },
  };
};

// Total number of open gigs, used by the browse page headline.
const countOpenGigs = (extraFilters = {}) => Gig.countDocuments({ status: "open", ...extraFilters });

// Search, filter, sort and page the available gigs.
const getGigs = async (req, res) => {
  try {
    // Only students can search for available gigs.
    if (req.user.role !== "student") {
      return res.status(403).json({
        message: "Only students can search for gigs.",
      });
    }

    const { page, limit, skip } = parsePagination(req.query);
    const { sortKey, sortSpec } = parseSort(req.query.sort);

    const built = buildGigFilters(req.query);
    if (built.error) {
      return res.status(400).json({ message: built.error });
    }

    const { filters } = built;
    const matchOnly = parseBoolean(req.query.matchOnly);
    const includeApplied = parseBoolean(req.query.includeApplied, true);

    // "Hide the gigs I already applied to" keeps the list useful after a few days.
    if (!includeApplied) {
      const applications = await Application.find({ studentId: req.user.userId })
        .select("gigId")
        .lean();
      const appliedIds = applications.map((application) => application.gigId).filter(Boolean);
      if (appliedIds.length > 0) filters._id = { $nin: appliedIds };
    }

    const profile = await getStudentSkillProfile(req.user.userId);
    const hasSkills = profile.skills.length > 0;

    const responseMeta = {
      page,
      limit,
      sort: sortKey,
      sortOptions: SORT_OPTIONS,
      matchOnly,
      includeApplied,
      skillProfile: {
        total: profile.skills.length,
        sample: profile.skills.slice(0, 12),
        sources: {
          cvSkills: profile.sources.cvSkills.length,
          projectSkills: profile.sources.projectSkills.length,
          savedSearchSkills: profile.sources.savedSearchSkills.length,
        },
      },
    };

    // The skills filter needs a skill list to work with. Without one, the honest
    // answer is "no gigs match your skills" plus a hint telling the student why.
    if (matchOnly && !hasSkills) {
      return res.status(200).json({
        gigs: [],
        count: 0,
        totalResults: 0,
        totalPages: 0,
        hasNext: false,
        hasPrev: false,
        ...responseMeta,
        message: "Add skills to your CV to use the skills filter.",
      });
    }

    // Fast path: no skill scoring is needed, so MongoDB does the paging.
    if (!matchOnly && !hasSkills && sortKey !== "match") {
      const [gigs, totalResults] = await Promise.all([
        Gig.find(filters)
          .populate("employerId", "name university profile.companyName")
          .sort(sortSpec)
          .skip(skip)
          .limit(limit)
          .lean(),
        Gig.countDocuments(filters),
      ]);

      return res.status(200).json(buildResponse(gigs, totalResults, { page, limit, skip }, responseMeta));
    }

    // Skill-scoring path: load only the fields needed to score every match,
    // order them, then fetch the full documents for the requested page only.
    const candidates = await Gig.find(filters)
      .select("skills stipend title createdAt")
      .lean();

    const scored = candidates.map((gig) => ({
      ...gig,
      ...scoreSkillMatch(gig.skills || [], profile.skills),
    }));

    const filtered = matchOnly ? scored.filter((gig) => gig.matchScore > 0) : scored;
    const totalResults = filtered.length;

    const sorted = sortGigs(filtered, sortKey);
    const pageSlice = sorted.slice(skip, skip + limit);
    const pageIds = pageSlice.map((gig) => gig._id);

    const fullGigs = pageIds.length === 0
      ? []
      : await Gig.find({ _id: { $in: pageIds } })
        .populate("employerId", "name university profile.companyName")
        .lean();

    const byId = new Map(fullGigs.map((gig) => [String(gig._id), gig]));
    const scoreById = new Map(pageSlice.map((gig) => [String(gig._id), gig]));

    // Keep the same order the sort decided on, and attach the match details.
    const ordered = pageIds
      .map((id) => {
        const gig = byId.get(String(id));
        if (!gig) return null;

        const { matchScore, matchedSkills, missingSkills } = scoreById.get(String(id));
        return { ...gig, matchScore, matchedSkills, missingSkills };
      })
      .filter(Boolean);

    return res.status(200).json(buildResponse(ordered, totalResults, { page, limit, skip }, responseMeta));
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// Sorts the scored gigs in JavaScript so the computed matchScore can be used.
const sortGigs = (gigs, sortKey) => {
  const list = [...gigs];
  const newestFirst = (first, second) => new Date(second.createdAt || 0) - new Date(first.createdAt || 0);

  switch (sortKey) {
    case "oldest":
      return list.sort((first, second) => new Date(first.createdAt || 0) - new Date(second.createdAt || 0));
    case "stipend-high":
      return list.sort((first, second) => (second.stipend || 0) - (first.stipend || 0) || newestFirst(first, second));
    case "stipend-low":
      return list.sort((first, second) => (first.stipend || 0) - (second.stipend || 0) || newestFirst(first, second));
    case "title":
      return list.sort((first, second) => String(first.title || "").localeCompare(String(second.title || "")));
    case "match":
      return list.sort((first, second) => (second.matchScore || 0) - (first.matchScore || 0) || newestFirst(first, second));
    case "newest":
    default:
      return list.sort(newestFirst);
  }
};

// Builds the paging envelope shared by every browse response.
const buildResponse = (gigs, totalResults, { page, limit, skip }, meta) => {
  const totalPages = Math.max(1, Math.ceil(totalResults / limit));

  return {
    gigs,
    count: gigs.length,
    totalResults,
    page,
    limit,
    totalPages,
    hasNext: skip + gigs.length < totalResults,
    hasPrev: page > 1,
    ...meta,
  };
};

// ============================================================
// Filter options that actually exist in the open gigs, so the browse
// page never shows a category or city that would return zero results.
// ============================================================
const getGigFilterOptions = async (req, res) => {
  try {
    if (req.user.role !== "student") {
      return res.status(403).json({ message: "Only students can browse gigs." });
    }

    const [categories, locations] = await Promise.all([
      Gig.distinct("category", { status: "open" }),
      Gig.distinct("location", { status: "open" }),
    ]);

    res.status(200).json({
      categories: categories.filter(Boolean).sort((first, second) => first.localeCompare(second)),
      locations: [...new Set(locations.filter(Boolean))].sort((first, second) => first.localeCompare(second)).slice(0, 60),
      defaults: { limit: DEFAULT_LIMIT, maxLimit: MAX_LIMIT },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createGig,
  getGigs,
  getGigFilterOptions,
  // Exported for tests.
  getStudentSkillProfile,
  sortGigs,
  countOpenGigs,
};
