const mongoose = require("mongoose");
const Application = require("../models/Application");
const { APPLICATION_STATUSES } = require("../models/Application");
const Gig = require("../models/Gig");

// ---- Module 2 / Feature 2: ATS Matching Algorithm ----
const CV = require("../models/CV");
const { calculateMatch } = require("../services/atsMatchingService");
// ---- End of Feature 2 imports ----

const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

const gigDetails = {
  path: "gigId",
  select: "title companyName location jobType workMode employerId",
};

// MODULE 2 / FEATURE 1: Load the signed-in student's applications for the Kanban board.
const getStudentApplications = asyncHandler(async (req, res) => {
  const applications = await Application.find({ studentId: req.user.userId })
    .populate({
      ...gigDetails,
      populate: { path: "employerId", select: "name" },
    })
    .sort({ updatedAt: -1 })
    .lean();

  res.json({ applications });
});

// MODULE 2 / FEATURE 1: Create a board card for a student applying to an open gig.
const createApplication = asyncHandler(async (req, res) => {
  const gigId = req.body?.gigId;
  if (!mongoose.isValidObjectId(gigId)) throw new HttpError(400, "Invalid gig id.");

  const gig = await Gig.findOne({ _id: gigId, status: "open" });
  if (!gig) throw new HttpError(404, "This gig is no longer available.");

  // ---- Module 2 / Feature 2: ATS Matching Algorithm ----

  // Retrieve the student's CV for AI-based matching.
  const cv = await CV.findOne({
    userId: req.user.userId,
  }).lean();

  // Default matching result if the student has no CV.
  let matchResult = {
    matchScore: 0,
    matchExplanation: "Student CV not found. Please complete your profile.",
    matchedSkills: [],
    missingSkills: gig.skills || [],
  };

  // Perform semantic matching when a CV is available.
  if (cv) {
    try {
      // Extract relevant information from the student's CV.
      const studentProfile = {
        skills: cv.skills || [],
        education: cv.education || [],
        projects: cv.projects || [],
        summary: cv.personalInfo?.summary || "",
      };

      // Extract the employer's job requirements.
      const jobRequirements = {
        title: gig.title,
        description: gig.description,
        skills: gig.skills || [],
        tags: gig.tags || [],
        experienceLevel: gig.experienceLevel,
        jobType: gig.jobType,
      };

      // Calculate the compatibility score using OpenRouter AI.
      matchResult = await calculateMatch(
        studentProfile,
        jobRequirements
      );

    } catch (error) {
      // Module 2 / Feature 2: Detailed ATS debugging
      console.error("========== ATS MATCHING ERROR ==========");
      console.error("Error message:", error.message);
      console.error("Full error:", error);
      console.error("========================================");

      matchResult = {
        matchScore: null,
        matchExplanation: "AI matching temporarily unavailable.",
        matchedSkills: [],
        missingSkills: [],
      };
    }
  }

  // ---- End of ATS Matching Algorithm ----

  try {
    const application = await Application.create({
      studentId: req.user.userId,
      gigId: gig._id,

      // ---- Module 2 / Feature 2: Store ATS results ----
      matchScore: matchResult.matchScore,
      matchExplanation: matchResult.matchExplanation,
      matchedSkills: matchResult.matchedSkills,
      missingSkills: matchResult.missingSkills,
      matchEvaluatedAt:
        matchResult.matchScore !== null ? new Date() : null,
      // ---- End of Feature 2 additions ----
    });
    res.status(201).json({ application });
  } catch (error) {
    if (error.code === 11000) {
      throw new HttpError(409, "You have already applied to this gig.");
    }
    throw error;
  }
});

const getEmployerApplications = asyncHandler(async (req, res) => {
  const gigIds = await Gig.distinct("_id", { employerId: req.user.userId });
  const applications = await Application.find({ gigId: { $in: gigIds } })
    .populate(gigDetails)
    .populate("studentId", "name email")

    // ---- Module 2 / Feature 2: Rank applicants by ATS score ----
    .sort({ matchScore: -1, updatedAt: -1 })
    // ---- End of Feature 2 addition ----

    .lean();

  res.json({ applications });
});

// MODULE 2 / FEATURE 2: Recalculate an existing application's ATS match.
const recalculateApplicationMatch = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, "Invalid application id.");
  }

  const application = await Application.findById(id);

  if (!application) {
    throw new HttpError(404, "Application not found.");
  }

  // Verify that the logged-in employer owns the gig.
  const gig = await Gig.findOne({
    _id: application.gigId,
    employerId: req.user.userId,
  });

  if (!gig) {
    throw new HttpError(404, "Application not found.");
  }

  // Retrieve the latest CV belonging to the applicant.
  const cv = await CV.findOne({
    userId: application.studentId,
  }).lean();

  if (!cv) {
    throw new HttpError(404, "Student CV not found. The student must complete their profile first.");
  }

  // Extract the latest information from the student's CV.
  const studentProfile = {
    skills: cv.skills || [],
    education: cv.education || [],
    projects: cv.projects || [],
    summary: cv.personalInfo?.summary || "",
  };

  // Extract the employer's job requirements.
  const jobRequirements = {
    title: gig.title,
    description: gig.description,
    skills: gig.skills || [],
    tags: gig.tags || [],
    experienceLevel: gig.experienceLevel,
    jobType: gig.jobType,
  };

  // Calculate the new ATS compatibility score.
  const matchResult = await calculateMatch(
    studentProfile,
    jobRequirements
  );

  // Update the existing application without changing its status.
  application.matchScore = matchResult.matchScore;
  application.matchExplanation = matchResult.matchExplanation;
  application.matchedSkills = matchResult.matchedSkills;
  application.missingSkills = matchResult.missingSkills;
  application.matchEvaluatedAt = new Date();

  await application.save();

  await application.populate(gigDetails);
  await application.populate("studentId", "name email");

  res.json({ application });
});

// MODULE 2 / FEATURE 1: Save an employer's status decision for the student's Kanban board.
const updateApplicationStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const status = req.body?.status;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid application id.");
  if (!APPLICATION_STATUSES.includes(status)) {
    throw new HttpError(400, "Choose a valid application status.");
  }

  const application = await Application.findById(id);
  if (!application) throw new HttpError(404, "Application not found.");

  const gig = await Gig.findOne({ _id: application.gigId, employerId: req.user.userId }).select("_id");
  if (!gig) throw new HttpError(404, "Application not found.");

  application.status = status;
  await application.save();
  await application.populate(gigDetails);

  res.json({ application });
});

module.exports = {
  getStudentApplications,
  createApplication,
  getEmployerApplications,
  recalculateApplicationMatch,
  updateApplicationStatus,
};