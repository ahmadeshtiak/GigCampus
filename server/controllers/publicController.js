// MODULE 3 / FEATURE 6: public Trust Score pages.
//
// These routes are intentionally unauthenticated: a Trust Score is only useful if a future
// employer (student CV) or a future student (company page) can see it before signing in.
// Only public profile data is exposed - never email, phone, payout details or ID documents.
const mongoose = require("mongoose");
const User = require("../models/User");
const CV = require("../models/CV");
const Gig = require("../models/Gig");
const LedgerEntry = require("../models/LedgerEntry");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const { trustProfileFor } = require("../services/projectReviewService");

const ensureId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid profile id.");
  return id;
};

const publicPersonalInfo = (personalInfo = {}) => ({
  fullName: personalInfo.fullName || "",
  location: personalInfo.location || "",
  summary: personalInfo.summary || "",
  website: personalInfo.website || "",
  linkedin: personalInfo.linkedin || "",
  github: personalInfo.github || "",
  photo: personalInfo.photo || "",
});

// GET /api/public/students/:userId - the student's CV plus their public Trust Score.
const getPublicStudent = asyncHandler(async (req, res) => {
  const userId = ensureId(req.params.userId);

  const user = await User.findById(userId);
  if (!user || user.role !== "student" || user.isBanned) {
    throw new HttpError(404, "This student profile is not available.");
  }

  const [cv, trust, completedProjects] = await Promise.all([
    CV.findOne({ userId }),
    trustProfileFor(userId, { limit: 8 }),
    // A project counts as completed once money was released for it (ledger entry exists).
    LedgerEntry.distinct("applicationId", { studentId: userId }).then((ids) => ids.length).catch(() => 0),
  ]);

  const cvDoc = cv && typeof cv.toObject === "function" ? cv.toObject() : cv || {};

  res.json({
    student: {
      id: String(user._id),
      name: user.name,
      university: user.university || "",
      headline: user.profile?.headline || "",
      bio: user.profile?.bio || "",
      location: user.profile?.location || "",
      avatarUrl: user.profile?.avatarUrl || "",
      memberSince: user.createdAt || null,
      completedProjects,
    },
    cv: {
      personalInfo: publicPersonalInfo(cvDoc.personalInfo),
      education: (cvDoc.education || []).map((item) => ({
        institution: item.institution || "",
        degree: item.degree || "",
        major: item.major || "",
        cgpa: item.cgpa || "",
        startYear: item.startYear || "",
        endYear: item.endYear || "",
      })),
      skills: cvDoc.skills || [],
      projects: (cvDoc.projects || []).map((project) => ({
        title: project.title || "",
        description: project.description || "",
        techStack: project.techStack || [],
        liveLink: project.liveLink || "",
      })),
      customSections: (cvDoc.customSections || []).map((section) => ({
        title: section.title || "",
        content: section.content || "",
      })),
      template: cvDoc.template || "classic",
    },
    trust,
    trustScore: trust.trustScore,
    reviewCount: trust.reviewCount,
  });
});

// GET /api/public/employers/:userId - the employer's company page plus their Trust Score.
const getPublicEmployer = asyncHandler(async (req, res) => {
  const userId = ensureId(req.params.userId);

  const user = await User.findById(userId);
  if (!user || user.role !== "employer" || user.isBanned) {
    throw new HttpError(404, "This company page is not available.");
  }

  const [trust, gigs, completedProjects] = await Promise.all([
    trustProfileFor(userId, { limit: 8 }),
    Gig.find({ employerId: userId, status: "open" }).sort({ createdAt: -1 }).limit(10),
    LedgerEntry.distinct("applicationId", { employerId: userId }).then((ids) => ids.length).catch(() => 0),
  ]);

  res.json({
    employer: {
      id: String(user._id),
      name: user.name,
      companyName: user.profile?.companyName || user.name,
      headline: user.profile?.headline || "",
      bio: user.profile?.bio || "",
      location: user.profile?.location || user.profile?.businessAddress || "",
      website: user.profile?.website || "",
      linkedin: user.profile?.linkedin || "",
      avatarUrl: user.profile?.avatarUrl || "",
      memberSince: user.createdAt || null,
      openGigs: gigs.length,
      completedProjects,
    },
    openGigs: gigs.map((gig) => ({
      id: String(gig._id),
      title: gig.title || "",
      jobType: gig.jobType || "",
      workMode: gig.workMode || "",
      location: gig.location || "",
      stipend: gig.stipend || 0,
      paymentPeriod: gig.paymentPeriod || "",
      skills: gig.skills || [],
      createdAt: gig.createdAt || null,
    })),
    trust,
    trustScore: trust.trustScore,
    reviewCount: trust.reviewCount,
  });
});

module.exports = { getPublicStudent, getPublicEmployer };
