const mongoose = require("mongoose");
const Application = require("../models/Application");
const { APPLICATION_STATUSES } = require("../models/Application");
const Gig = require("../models/Gig");
const Milestone = require("../models/Milestone");
const Payment = require("../models/Payment");

// ---- Module 2 / Feature 2: ATS Matching Algorithm ----
const CV = require("../models/CV");
const { calculateMatch, keywordOverlap } = require("../services/atsMatchingService");
// Freemium / M2.2: free plans get keyword overlap only; SME Pro gets the LLM score + summary.
const User = require("../models/User");
const { planState } = require("../utils/subscription");
const { tierName } = require("../constants/billing");
// ---- End of Feature 2 imports ----

// ---- Module 2 / Feature 3: Employer dashboard ----
const { majorFromEducation, pastRatingFor } = require("../utils/applicantInsights");
// ---- End of Feature 3 imports ----

const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

const gigDetails = {
  path: "gigId",
  select: "title companyName location jobType workMode employerId currency",
};

// 23101106-Application Kanban Board — GET /api/applications. This feeds the whole board:
// every application of the logged-in student, newest first, with the gig + employer name
// joined in (populate) so each card can print the company and job title.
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

// 23101106-Application Kanban Board — POST /api/applications. This is what puts a card into the
// "Applied" column: a new Application document with status default "Applied".
// MODULE 2 / FEATURE 1: Create a board card for a student applying to an open gig.
const createApplication = asyncHandler(async (req, res) => {
  const gigId = req.body?.gigId;
  if (!mongoose.isValidObjectId(gigId)) throw new HttpError(400, "Invalid gig id.");

  const gig = await Gig.findOne({ _id: gigId, status: "open" });
  if (!gig) throw new HttpError(404, "This gig is no longer available.");

  // ---- Module 2 / Feature 2 + Freemium / M2.2: ATS Matching ----
  // Every application records a deterministic keyword overlap. The full LLM score and the
  // 2-sentence candidate summary are only produced when the employer has SME Pro.
  const cv = await CV.findOne({ userId: req.user.userId }).lean();

  const studentProfile = cv
    ? {
      skills: cv.skills || [],
      education: cv.education || [],
      projects: cv.projects || [],
      summary: cv.personalInfo?.summary || "",
    }
    : { skills: [], education: [], projects: [], summary: "" };

  const jobRequirements = {
    title: gig.title,
    description: gig.description,
    skills: gig.skills || [],
    tags: gig.tags || [],
    experienceLevel: gig.experienceLevel,
    jobType: gig.jobType,
  };

  const overlap = keywordOverlap(studentProfile, jobRequirements);

  let matchPayload = {
    matchEngine: "keyword",
    matchScore: null,
    matchExplanation: cv
      ? `Keyword overlap: ${overlap.keywordOverlapCount} of ${overlap.keywordOverlapTotal} required skills found in the profile.`
      : "Student CV not found. Please complete your profile.",
    matchSummary: "",
    matchedSkills: overlap.matchedSkills,
    missingSkills: overlap.missingSkills,
    keywordOverlapCount: overlap.keywordOverlapCount,
    keywordOverlapTotal: overlap.keywordOverlapTotal,
  };

  const employer = await User.findById(gig.employerId).select("role subscription");
  const employerPlan = planState(employer);

  if (cv && employerPlan.active) {
    try {
      const semantic = await calculateMatch(studentProfile, jobRequirements);
      matchPayload = {
        matchEngine: "llm",
        matchScore: semantic.matchScore,
        matchExplanation: semantic.matchExplanation,
        matchSummary: semantic.matchSummary || "",
        matchedSkills: semantic.matchedSkills,
        missingSkills: semantic.missingSkills,
        keywordOverlapCount: overlap.keywordOverlapCount,
        keywordOverlapTotal: overlap.keywordOverlapTotal,
      };
    } catch (error) {
      // The keyword overlap above is still valid, so the application keeps its data.
      console.error("ATS MATCHING ERROR:", error.message);
    }
  }

  // ---- End of ATS Matching Algorithm ----
  // ---- End of ATS Matching Algorithm ----

  try {
    const application = await Application.create({
      studentId: req.user.userId,
      gigId: gig._id,

      // ---- Module 2 / Feature 2 + Freemium / M2.2: Store ATS results ----
      ...matchPayload,
      matchEvaluatedAt: new Date(),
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
  const employer = await User.findById(req.user.userId).select("role subscription");
  const employerPlan = planState(employer);

  const applications = await Application.find({ gigId: { $in: gigIds } })
    .populate(gigDetails)
    .populate("studentId", "name email")

    // ---- Module 2 / Feature 2: Rank applicants by ATS score ----
    .sort({ matchScore: -1, updatedAt: -1 })
    // ---- End of Feature 2 addition ----

    .lean();

  // ---- Module 2 / Feature 3: Add each applicant's major and past rating for the dashboard filters. ----
  // Two batched queries for all applicants (not one query per card).
  const studentIds = [...new Set(applications.map((item) => String(item.studentId?._id || "")).filter(Boolean))];
  const [cvs, ratedRows] = await Promise.all([
    CV.find({ userId: { $in: studentIds } }).select("userId education").lean(),
    Application.find({ studentId: { $in: studentIds }, "rating.score": { $gte: 1 } })
      .select("studentId rating.score")
      .lean(),
  ]);
  const majorByStudent = new Map(cvs.map((cv) => [String(cv.userId), majorFromEducation(cv.education)]));

  const enriched = applications.map((item) => ({
    ...item,
    major: majorByStudent.get(String(item.studentId?._id)) || "",
    pastRating: pastRatingFor(item, ratedRows),
  }));
  // ---- End of Feature 3 addition ----

  // Freemium / M2.2: only SME Pro employers see the LLM score and summary.
  // Free employers keep the keyword overlap they are entitled to.
  const visible = employerPlan.active
    ? enriched
    : enriched.map((item) => ({
      ...item,
      matchScore: null,
      matchExplanation: item.keywordOverlapTotal
        ? `Keyword overlap: ${item.keywordOverlapCount} of ${item.keywordOverlapTotal} required skills.`
        : "",
      matchSummary: "",
      matchEngine: item.keywordOverlapTotal ? "keyword" : "none",
    }));

  res.json({
    applications: visible,
    ats: {
      semantic: employerPlan.active,
      tier: employerPlan.tierName,
      upgradeTier: "SME Pro",
    },
  });
});

// Freemium / M2.2 (student side): "Pre-Apply Match Check".
// Shows a student what a gig needs and which skills they are missing *before* applying,
// so they can improve their CV or pick a better-fit gig. Student Pro only.
const previewGigMatch = asyncHandler(async (req, res) => {
  const { gigId } = req.params;
  if (!mongoose.isValidObjectId(gigId)) throw new HttpError(400, "Invalid gig id.");

  const student = await User.findById(req.user.userId).select("role subscription");
  const studentPlan = planState(student);

  if (!studentPlan.active) {
    throw new HttpError(
      402,
      `The Pre-Apply Match Check is a ${tierName("student")} feature. Upgrade to see which skills you are missing before applying.`,
      [{ field: "subscription", message: "student_pro_required", feature: "preapply_match" }]
    );
  }

  const gig = await Gig.findOne({ _id: gigId, status: "open" }).select(
    "title skills tags description experienceLevel jobType companyName"
  );
  if (!gig) throw new HttpError(404, "This gig is no longer available.");

  const cv = await CV.findOne({ userId: req.user.userId }).lean();
  const studentProfile = {
    skills: cv?.skills || [],
    education: cv?.education || [],
    projects: cv?.projects || [],
    summary: cv?.personalInfo?.summary || "",
  };

  const overlap = keywordOverlap(studentProfile, {
    title: gig.title,
    description: gig.description,
    skills: gig.skills || [],
    tags: gig.tags || [],
    experienceLevel: gig.experienceLevel,
    jobType: gig.jobType,
  });

  const alreadyApplied = await Application.exists({ studentId: req.user.userId, gigId: gig._id });

  const readiness = overlap.keywordOverlapTotal === 0
    ? "This gig does not list required skills, so there is nothing to compare."
    : overlap.missingSkills.length === 0
      ? "You already cover every required skill. This is a strong fit to apply for."
      : `You cover ${overlap.matchedSkills.length} of ${overlap.keywordOverlapTotal} required skills. Add ${overlap.missingSkills.slice(0, 3).join(", ")} to your CV to strengthen your application.`;

  res.json({
    gig: { _id: gig._id, title: gig.title, companyName: gig.companyName || "" },
    alreadyApplied: Boolean(alreadyApplied),
    hasCv: Boolean(cv),
    requiredSkills: overlap.requiredSkills,
    matchedSkills: overlap.matchedSkills,
    missingSkills: overlap.missingSkills,
    keywordOverlapCount: overlap.keywordOverlapCount,
    keywordOverlapTotal: overlap.keywordOverlapTotal,
    readiness,
  });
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

  // 1-click re-evaluation is an SME Pro feature; free employers get keyword overlap only.
  const employer = await User.findById(req.user.userId).select("role subscription");
  const employerPlan = planState(employer);

  if (!employerPlan.active) {
    const overlap = keywordOverlap(studentProfile, jobRequirements);

    throw new HttpError(
      402,
      `Re-evaluating a candidate with the AI match score is a ${tierName("employer")} feature. Upgrade to unlock it. Your current keyword overlap is ${overlap.keywordOverlapCount} of ${overlap.keywordOverlapTotal} skills.`,
      [{ field: "subscription", message: "sme_pro_required", feature: "ats_reevaluate" }]
    );
  }

  // Calculate the new ATS compatibility score.
  const matchResult = await calculateMatch(
    studentProfile,
    jobRequirements
  );

  const overlap = keywordOverlap(studentProfile, jobRequirements);

  // Update the existing application without changing its status.
  application.matchEngine = "llm";
  application.matchScore = matchResult.matchScore;
  application.matchExplanation = matchResult.matchExplanation;
  application.matchSummary = matchResult.matchSummary || "";
  application.matchedSkills = matchResult.matchedSkills;
  application.missingSkills = matchResult.missingSkills;
  application.keywordOverlapCount = overlap.keywordOverlapCount;
  application.keywordOverlapTotal = overlap.keywordOverlapTotal;
  application.matchEvaluatedAt = new Date();

  await application.save();

  await application.populate(gigDetails);
  await application.populate("studentId", "name email");

  res.json({ application });
});

// 23101106-Application Kanban Board — the ONLY place a card is moved between columns.
// PATCH /api/applications/:id/status. It checks the status is in APPLICATION_STATUSES,
// checks the caller owns the gig, then saves. A new column must exist in the model enum first.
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

  if (application.status === "Hired" && status !== "Hired") {
    const [hasAssignments, hasPayments] = await Promise.all([
      Milestone.exists({ applicationId: application._id }),
      Payment.exists({ applicationId: application._id }),
    ]);
    if (hasAssignments || hasPayments) {
      throw new HttpError(409, "A hire with assigned work or payment records cannot be moved out of Hired.");
    }
  }

  if (status === "Hired" && !application.hiredAt) application.hiredAt = new Date();
  if (application.status === "Hired" && status !== "Hired") application.hiredAt = null;
  application.status = status;
  await application.save();
  await application.populate(gigDetails);

  res.json({ application });
});

// MODULE 2 / FEATURE 3: Let an employer rate a candidate they hired (1-5). Other employers later
// see only the candidate's average on their dashboard filters.
const rateApplication = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const score = req.body?.score;
  const comment = typeof req.body?.comment === "string" ? req.body.comment.trim().slice(0, 500) : "";

  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid application id.");
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new HttpError(400, "Rating must be a whole number from 1 to 5.");
  }

  const application = await Application.findById(id);
  if (!application) throw new HttpError(404, "Application not found.");

  const gig = await Gig.findOne({ _id: application.gigId, employerId: req.user.userId }).select("_id");
  if (!gig) throw new HttpError(404, "Application not found.");

  if (application.status !== "Hired") {
    throw new HttpError(409, "You can rate a candidate once they are marked as Hired.");
  }

  application.rating = { score, comment, ratedAt: new Date() };
  await application.save();

  res.json({ application: { _id: application._id, rating: application.rating } });
});

module.exports = {
  previewGigMatch,
  getStudentApplications,
  createApplication,
  getEmployerApplications,
  recalculateApplicationMatch,
  updateApplicationStatus,
  rateApplication,
};