const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Application = require("../models/Application");
const Certificate = require("../models/Certificate");
const Gig = require("../models/Gig");
const Milestone = require("../models/Milestone");
const User = require("../models/User");
const images = require("../services/certificateImageService");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

// Why a hire cannot be completed yet, or "" when it can.
// Internships may have no milestones; other gigs need at least one approved.
function completionBlocker(milestones, jobType) {
  if (milestones.some((item) => item.status !== "Approved")) return "Approve all assignments first.";
  if (!milestones.length && jobType !== "Internship") return "Assign and approve at least one milestone first.";
  return "";
}

const listCertificates = asyncHandler(async (req, res) => {
  const { userId } = req.user;
  const user = await User.findById(userId).select("role");
  const isEmployer = user?.role === "employer";
  const certificates = await Certificate.find(isEmployer ? { employerId: userId } : { studentId: userId })
    .sort({ completedAt: -1 }).lean();

  let hires = [];
  if (isEmployer) {
    const gigs = await Gig.find({ employerId: userId }).select("title jobType").lean();
    const applications = await Application.find({
      gigId: { $in: gigs.map((gig) => gig._id) },
      status: "Hired",
      _id: { $nin: certificates.map((item) => item.applicationId) },
    }).populate("studentId", "name").lean();
    const milestones = await Milestone.find({ applicationId: { $in: applications.map((item) => item._id) } })
      .select("applicationId status").lean();
    hires = applications.map((application) => {
      const gig = gigs.find((item) => String(item._id) === String(application.gigId));
      const own = milestones.filter((item) => String(item.applicationId) === String(application._id));
      return {
        applicationId: application._id,
        studentName: application.studentId?.name,
        gigTitle: gig?.title,
        blocker: completionBlocker(own, gig?.jobType),
      };
    });
  }
  res.json({ certificates, hires });
});

// The employer confirms completion; the certificate is then generated automatically.
const completeAndIssue = asyncHandler(async (req, res) => {
  const { applicationId } = req.body || {};
  if (!mongoose.isValidObjectId(applicationId)) throw new HttpError(400, "Invalid application id.");

  const application = await Application.findById(applicationId);
  const gig = application && await Gig.findOne({ _id: application.gigId, employerId: req.user.userId });
  if (!gig) throw new HttpError(404, "Application not found.");
  if (application.status !== "Hired") throw new HttpError(409, "Only a hired student can receive a certificate.");

  const existing = await Certificate.findOne({ applicationId });
  if (existing) return res.json({ certificate: existing });

  const milestones = await Milestone.find({ applicationId }).select("status");
  const blocker = completionBlocker(milestones, gig.jobType);
  if (blocker) throw new HttpError(409, blocker);
  if (!images.config()) throw new HttpError(503, "Certificates need Cloudinary settings on the server.");

  const [student, employer] = await Promise.all([
    User.findById(application.studentId).select("name"),
    User.findById(req.user.userId).select("name profile.companyName"),
  ]);
  if (!student || !employer) throw new HttpError(404, "Account not found.");

  const details = {
    code: `GC-${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
    studentName: student.name,
    smeName: employer.profile?.companyName || gig.companyName || employer.name,
    gigTitle: gig.title,
    startDate: application.hiredAt || application.createdAt,
    completedAt: new Date(),
  };

  let imageUrl;
  try {
    imageUrl = await images.createCertificateImage(details);
  } catch (error) {
    console.error("[certificate]", error.message);
    throw new HttpError(502, "The certificate image could not be generated. Nothing was marked complete; try again.");
  }

  try {
    const certificate = await Certificate.create({
      ...details, imageUrl, applicationId, studentId: student._id, employerId: req.user.userId,
    });
    return res.status(201).json({ certificate });
  } catch (error) {
    if (error.code !== 11000) throw error;
    return res.json({ certificate: await Certificate.findOne({ applicationId }) });
  }
});

// A completed gig takes no new milestones.
const blockCompletedHire = asyncHandler(async (req, _res, next) => {
  const { applicationId, subtasks } = req.body || {};
  // A request without subtasks is invalid anyway; let the milestone controller reject it without a lookup.
  if (!subtasks?.length) return next();
  if (mongoose.isValidObjectId(applicationId) && await Certificate.exists({ applicationId })) {
    throw new HttpError(409, "This gig is completed and certified, so no new assignments can be added.");
  }
  next();
});

module.exports = { completionBlocker, listCertificates, completeAndIssue, blockCompletedHire };
