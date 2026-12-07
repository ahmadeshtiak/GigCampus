const Gig = require("../models/Gig");

const { notifyMatchingStudents } = require("../services/savedSearchNotificationService");

// Converts comma-separated filter values into an array.
const parseFilters = (value) => {
  if (!value) return [];

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
};

// Escapes special characters before using user input in a regular expression.
const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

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

// Search and filter available gigs
const getGigs = async (req, res) => {
  try {
    // Only students can search for available gigs.
    if (req.user.role !== "student") {
      return res.status(403).json({
        message: "Only students can search for gigs.",
      });
    }

    const {
      keywords,
      skills,
      jobType,
      workMode,
      experienceLevel,
      minStipend,
      location,
    } = req.query;

    // Start by retrieving only currently open gigs.
    const filters = {
      status: "open",
    };

    // Search gig titles and descriptions using keywords.
    if (keywords && keywords.trim()) {
      const keywordRegex = new RegExp(
        escapeRegex(keywords.trim()),
        "i"
      );

      filters.$or = [
        { title: keywordRegex },
        { description: keywordRegex },
      ];
    }

    // Filter gigs by required skills.
    const skillFilters = parseFilters(skills);

    if (skillFilters.length > 0) {
      filters.skills = {
        $in: skillFilters.map(
          (skill) => new RegExp(escapeRegex(skill), "i")
        ),
      };
    }

    // Filter gigs by job type.
    const jobTypeFilters = parseFilters(jobType);

    if (jobTypeFilters.length > 0) {
      filters.jobType = {
        $in: jobTypeFilters.map(
          (type) => new RegExp(escapeRegex(type), "i")
        ),
      };
    }

    // Filter gigs by work arrangement.
    const workModeFilters = parseFilters(workMode);

    if (workModeFilters.length > 0) {
      filters.workMode = {
        $in: workModeFilters.map(
          (mode) => new RegExp(escapeRegex(mode), "i")
        ),
      };
    }

    // Filter gigs by required experience level.
    const experienceFilters = parseFilters(experienceLevel);

    if (experienceFilters.length > 0) {
      filters.experienceLevel = {
        $in: experienceFilters.map(
          (level) => new RegExp(escapeRegex(level), "i")
        ),
      };
    }

    // Return gigs offering at least the student's minimum stipend.
    if (minStipend !== undefined && minStipend !== "") {
      const minimum = Number(minStipend);

      if (!Number.isFinite(minimum) || minimum < 0) {
        return res.status(400).json({
          message: "Minimum stipend must be a valid non-negative number.",
        });
      }

      filters.stipend = {
        $gte: minimum,
      };
    }

    // Filter gigs by location.
    if (location && location.trim()) {
      filters.location = new RegExp(
        escapeRegex(location.trim()),
        "i"
      );
    }

    // Retrieve matching gigs, showing the newest ones first.
    const gigs = await Gig.find(filters)
      .populate("employerId", "name university")
      .sort({ createdAt: -1 });

    res.status(200).json({
      count: gigs.length,
      gigs,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = {
  createGig,
  getGigs,
};
