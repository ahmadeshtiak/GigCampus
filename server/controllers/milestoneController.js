const mongoose = require("mongoose");
const fs = require("node:fs");
const path = require("node:path");
const Milestone = require("../models/Milestone");
const { MILESTONE_STATUSES } = require("../models/Milestone");
const Application = require("../models/Application");
const Gig = require("../models/Gig");
const { ensureMilestonePayment } = require("../services/paymentService");
const { createInvoiceForMilestone } = require("../services/invoiceService");
// MODULE 3 / FEATURE 5: the approved stage amount comes from the contract schedule and
// is released automatically through the payment gateway into the student's wallet.
const { resolveMilestoneAmount } = require("../services/milestoneSchedule");
const { releasePaymentAutomatically } = require("../services/paymentReleaseService");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const milestoneUploadDir = path.resolve(__dirname, "../uploads/milestones");

function normalizeSubtasks(input, milestoneDueDate) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 20) {
    throw new HttpError(400, "Add between 1 and 20 subtasks.");
  }
  return input.map((subtask) => {
    const title = typeof subtask?.title === "string" ? subtask.title.trim() : "";
    const description = typeof subtask?.description === "string" ? subtask.description.trim() : "";
    const dueDate = subtask?.dueDate ? new Date(subtask.dueDate) : null;
    if (!title || title.length > 120 || description.length > 500) {
      throw new HttpError(400, "Each subtask needs a title under 120 characters and description under 500 characters.");
    }
    if (dueDate && (Number.isNaN(dueDate.getTime()) || dueDate > milestoneDueDate)) {
      throw new HttpError(400, "Subtask deadlines must be valid and no later than the assignment deadline.");
    }
    return { title, description, dueDate };
  });
}

const createMilestone = asyncHandler(async (req, res) => {
  const applicationId = req.body?.applicationId;
  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
  const paymentAmount = Number(req.body?.paymentAmount);
  const dueDate = new Date(req.body?.dueDate);
  const subtasks = normalizeSubtasks(req.body?.subtasks, dueDate);

  if (!mongoose.isValidObjectId(applicationId)) {
    throw new HttpError(400, "Invalid application id.");
  }
  if (!title || title.length > 120 || !description || description.length > 2000) {
    throw new HttpError(400, "Enter a title and description within the allowed limits.");
  }
  if (Number.isNaN(dueDate.getTime())) throw new HttpError(400, "Enter a valid due date.");
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (dueDate < today) throw new HttpError(400, "Assignment deadlines cannot be in the past.");
  if (!Number.isFinite(paymentAmount) || paymentAmount < 0 || paymentAmount > 100000000) {
    throw new HttpError(400, "Enter a valid assignment payment amount.");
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

  const previousMilestone = await Milestone.findOne({ applicationId }).sort({ createdAt: -1 });
  if (previousMilestone && previousMilestone.status !== "Approved") {
    throw new HttpError(409, "The current assignment must be approved before creating the next stage.");
  }

  const sequence = await Milestone.countDocuments({ applicationId }) + 1;
  let milestone;
  try {
    milestone = await Milestone.create({
      applicationId,
      gigId: application.gigId._id,
      studentId: application.studentId._id,
      employerId: req.user.userId,
      title,
      description,
      dueDate,
      sequence,
      paymentAmount,
      subtasks,
      status: "Pending",
    });
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, "The next assignment stage was created by another request. Refresh and try again.");
    throw error;
  }

  await milestone.populate("studentId", "name email");

  res.status(201).json({ milestone });
});

const getEmployerMilestones = asyncHandler(async (req, res) => {
  const milestones = await Milestone.find({ employerId: req.user.userId })
    .populate("applicationId", "status")
    .populate("gigId", "title companyName currency")
    .populate("studentId", "name email")
    .sort({ createdAt: -1 })
    .lean();

  res.json({ milestones });
});

const getStudentMilestones = asyncHandler(async (req, res) => {
  const milestones = await Milestone.find({ studentId: req.user.userId })
    .populate("applicationId", "status")
    .populate("gigId", "title companyName employerId currency")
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
    .populate("gigId", "title companyName currency")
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

  if (!["Pending", "Revision Requested"].includes(milestone.status)) {
    throw new HttpError(409, "Only an active assignment can be submitted.");
  }
  const submissionNote = typeof req.body?.submissionNote === "string" ? req.body.submissionNote.trim() : "";
  if (submissionNote.length > 2000) {
    throw new HttpError(400, "Submission notes must be 2,000 characters or fewer.");
  }
  if (!req.file && !submissionNote) {
    throw new HttpError(400, "Add a submission note or attach a deliverable.");
  }
  if ((milestone.subtasks || []).some((subtask) => !subtask.completedAt)) {
    throw new HttpError(409, "Complete every subtask before submitting this assignment.");
  }

  if (req.file) {
    milestone.submittedFile = {
      originalFilename: req.file.originalname,
      storedFilename: req.file.filename,
      fileUrl: `/api/milestones/${milestone._id}/file`,
      uploadedAt: new Date(),
    };
  }
  milestone.submissionNote = submissionNote;
  milestone.status = "Submitted";
  await milestone.save();

  await milestone.populate("studentId", "name email");

  res.json({ milestone });
});

const downloadMilestoneFile = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid milestone id.");
  const milestone = await Milestone.findById(id);
  if (!milestone) throw new HttpError(404, "Assignment not found.");
  if (String(milestone.studentId) !== req.user.userId && String(milestone.employerId) !== req.user.userId) {
    throw new HttpError(404, "Assignment file not found.");
  }
  const filename = milestone.submittedFile?.storedFilename ||
    (milestone.submittedFile?.fileUrl ? path.basename(milestone.submittedFile.fileUrl) : "");
  const filePath = path.resolve(milestoneUploadDir, filename);
  if (!filename || path.dirname(filePath) !== milestoneUploadDir || !fs.existsSync(filePath)) {
    throw new HttpError(404, "Assignment file not found.");
  }
  res.download(filePath, milestone.submittedFile.originalFilename || filename);
});

const updateSubtask = asyncHandler(async (req, res) => {
  const { id, subtaskId } = req.params;
  if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(subtaskId)) {
    throw new HttpError(400, "Invalid assignment or subtask id.");
  }
  if (typeof req.body?.completed !== "boolean") {
    throw new HttpError(400, "Choose whether this subtask is complete.");
  }
  const milestone = await Milestone.findOne({ _id: id, studentId: req.user.userId });
  if (!milestone) throw new HttpError(404, "Assignment not found.");
  if (!["Pending", "Revision Requested"].includes(milestone.status)) {
    throw new HttpError(409, "Subtasks cannot be changed after submission.");
  }
  const subtask = milestone.subtasks.id(subtaskId);
  if (!subtask) throw new HttpError(404, "Subtask not found.");
  const updatedMilestone = await Milestone.findOneAndUpdate(
    {
      _id: id,
      studentId: req.user.userId,
      status: { $in: ["Pending", "Revision Requested"] },
      "subtasks._id": subtaskId,
    },
    { $set: { "subtasks.$.completedAt": req.body.completed ? new Date() : null } },
    { new: true, runValidators: true }
  );
  if (!updatedMilestone) throw new HttpError(409, "The assignment changed before this subtask could be updated.");
  res.json({ milestone: updatedMilestone });
});

const updateMilestoneStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const status = req.body?.status;
  const employerFeedback = req.body?.employerFeedback;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, "Invalid milestone id.");
  }

  if (!MILESTONE_STATUSES.includes(status)) {
    throw new HttpError(400, "Invalid milestone status.");
  }

  if (!["Approved", "Revision Requested"].includes(status)) {
    throw new HttpError(400, "Choose Approved or Revision Requested.");
  }
  if (employerFeedback !== undefined && typeof employerFeedback !== "string") {
    throw new HttpError(400, "Review feedback must be text.");
  }
  if (typeof employerFeedback === "string" && employerFeedback.length > 2000) {
    throw new HttpError(400, "Review feedback must be 2,000 characters or fewer.");
  }

  const milestone = await Milestone.findById(id);
  if (!milestone) {
    throw new HttpError(404, "Milestone not found.");
  }

  if (milestone.employerId.toString() !== req.user.userId) {
    throw new HttpError(403, "You can only update milestones for your own gigs.");
  }

  if (milestone.status !== "Submitted") {
    throw new HttpError(409, "Only submitted assignments can be reviewed.");
  }
  if (status === "Revision Requested" && !String(employerFeedback || "").trim()) {
    throw new HttpError(400, "Add feedback when requesting a revision.");
  }

  const updates = { status };
  if (employerFeedback !== undefined) updates.employerFeedback = employerFeedback.trim();
  const updatedMilestone = await Milestone.findOneAndUpdate(
    { _id: id, employerId: req.user.userId, status: "Submitted" },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!updatedMilestone) throw new HttpError(409, "This assignment was already reviewed.");

  // MODULE 3 / FEATURE 5: approving a submitted stage releases its payment automatically.
  let release = null;
  let releaseError = "";

  if (status === "Approved") {
    try {
      // 1. The amount comes from the finalized contract's payment schedule when there is one.
      const resolved = await resolveMilestoneAmount(updatedMilestone);

      // Record the contract amount on the stage so every page shows what was paid.
      if ((!updatedMilestone.paymentAmount || updatedMilestone.paymentAmount <= 0) && resolved.amount > 0) {
        updatedMilestone.paymentAmount = resolved.amount;
        await updatedMilestone.save();
      }

      const payment = await ensureMilestonePayment(updatedMilestone, {
        amount: resolved.amount,
        amountSource: resolved.source,
        contractId: resolved.contract?._id,
      });

      // 2. Gateway -> commission -> student's wallet.
      if (payment) {
        release = await releasePaymentAutomatically(payment);
      }

      // 23101106-Automated Invoicing: THIS is the trigger line for MODULE 3 / FEATURE 7.
      // Approving a milestone -> payment released -> tax receipt/invoice row created here.
      // 3. Invoice for the same stage (existing behaviour), for the amount actually released.
      try {
        await createInvoiceForMilestone(updatedMilestone, { grossAmount: release?.payment?.amount });
      } catch (invoiceError) {
        console.error("Failed to create invoice:", invoiceError);
        // Don't fail the milestone approval if invoice creation fails
      }
    } catch (paymentError) {
      // The milestone approval itself must not be lost because a gateway call failed;
      // the payment stays payable and can be retried from the payments page.
      console.error("Automatic payment release failed:", paymentError.message);
      releaseError = paymentError.message;
    }
  }

  await updatedMilestone.populate("studentId", "name email");

  res.json({
    milestone: updatedMilestone,
    payment: release?.payment || null,
    walletCredit: release?.credited ? {
      net: release.breakdown.net,
      commission: release.breakdown.commission,
      gross: release.breakdown.gross,
      availableBalance: release.wallet?.availableBalance,
      credited: release.credited,
    } : null,
    paymentReleaseError: releaseError || undefined,
  });
});

module.exports = {
  createMilestone,
  getEmployerMilestones,
  getStudentMilestones,
  getMilestoneById,
  uploadMilestoneFile,
  downloadMilestoneFile,
  updateSubtask,
  updateMilestoneStatus,
};
