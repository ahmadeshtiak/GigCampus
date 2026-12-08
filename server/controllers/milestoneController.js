const mongoose = require("mongoose");
const Milestone = require("../models/Milestone");
const { MILESTONE_STATUSES } = require("../models/Milestone");
const Application = require("../models/Application");
const Gig = require("../models/Gig");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

const createMilestone = asyncHandler(async (req, res) => {
  const { applicationId, title, description, dueDate } = req.body;

  if (!mongoose.isValidObjectId(applicationId)) {
    throw new HttpError(400, "Invalid application id.");
  }

  const application = await Application.findById(applicationId)
    .populate("gigId")
    .populate("studentId");

  if (!application) {
    throw new HttpError(404, "Application not found.");
  }

  if (application.status !== "Hired") {
    throw new HttpError(400, "Milestones can only be created for hired students.");
  }

  const gig = await Gig.findOne({ _id: application.gigId._id, employerId: req.user.userId });
  if (!gig) {
    throw new HttpError(403, "You can only create milestones for your own gigs.");
  }

  const milestone = await Milestone.create({
    applicationId,
    gigId: application.gigId._id,
    studentId: application.studentId._id,
    employerId: req.user.userId,
    title,
    description,
    dueDate,
    status: "Pending",
  });

  await milestone.populate("studentId", "name email");

  res.status(201).json({ milestone });
});

const getEmployerMilestones = asyncHandler(async (req, res) => {
  const gigIds = await Gig.distinct("_id", { employerId: req.user.userId });
  const applicationIds = await Application.distinct("_id", { gigId: { $in: gigIds }, status: "Hired" });

  const milestones = await Milestone.find({ applicationId: { $in: applicationIds } })
    .populate("applicationId", "status")
    .populate("gigId", "title companyName")
    .populate("studentId", "name email")
    .sort({ createdAt: -1 })
    .lean();

  res.json({ milestones });
});

const getStudentMilestones = asyncHandler(async (req, res) => {
  const milestones = await Milestone.find({ studentId: req.user.userId })
    .populate("applicationId", "status")
    .populate("gigId", "title companyName employerId")
    .populate("employerId", "name email")
    .sort({ dueDate: 1, createdAt: -1 })
    .lean();

  res.json({ milestones });
});

const getMilestoneById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, "Invalid milestone id.");
  }

  const milestone = await Milestone.findById(id)
    .populate("applicationId", "status")
    .populate("gigId", "title companyName")
    .populate("studentId", "name email")
    .populate("employerId", "name email")
    .lean();

  if (!milestone) {
    throw new HttpError(404, "Milestone not found.");
  }

  if (milestone.studentId._id.toString() !== req.user.userId && milestone.employerId._id.toString() !== req.user.userId) {
    throw new HttpError(403, "You do not have permission to view this milestone.");
  }

  res.json({ milestone });
});

const uploadMilestoneFile = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, "Invalid milestone id.");
  }

  const milestone = await Milestone.findById(id);
  if (!milestone) {
    throw new HttpError(404, "Milestone not found.");
  }

  if (milestone.studentId.toString() !== req.user.userId) {
    throw new HttpError(403, "You can only upload files to your own milestones.");
  }

  if (!req.file) {
    throw new HttpError(400, "No file uploaded.");
  }

  milestone.submittedFile = {
    originalFilename: req.file.originalname,
    fileUrl: `/uploads/milestones/${req.file.filename}`,
    uploadedAt: new Date(),
  };
  milestone.status = "Submitted";
  await milestone.save();

  await milestone.populate("studentId", "name email");

  res.json({ milestone });
});

const updateMilestoneStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, employerFeedback } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, "Invalid milestone id.");
  }

  if (!MILESTONE_STATUSES.includes(status)) {
    throw new HttpError(400, "Invalid milestone status.");
  }

  if (status === "Pending") {
    throw new HttpError(400, "Cannot set milestone back to Pending.");
  }

  const milestone = await Milestone.findById(id);
  if (!milestone) {
    throw new HttpError(404, "Milestone not found.");
  }

  if (milestone.employerId.toString() !== req.user.userId) {
    throw new HttpError(403, "You can only update milestones for your own gigs.");
  }

  if (milestone.status === "Approved" && status !== "Approved") {
    throw new HttpError(400, "Cannot change status of an approved milestone.");
  }

  milestone.status = status;
  if (employerFeedback !== undefined) {
    milestone.employerFeedback = employerFeedback;
  }
  await milestone.save();

  await milestone.populate("studentId", "name email");

  res.json({ milestone });
});

module.exports = {
  createMilestone,
  getEmployerMilestones,
  getStudentMilestones,
  getMilestoneById,
  uploadMilestoneFile,
  updateMilestoneStatus,
};
