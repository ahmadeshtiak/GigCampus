// Plagiarism and AI-code scan endpoints [23201097].
const express = require("express");
const mongoose = require("mongoose");
const authMiddleware = require("../middleware/authMiddleware");
const { requireEmployer } = require("../middleware/requireEmployer");
const { errorHandler } = require("../middleware/errorHandler");
const Milestone = require("../models/Milestone");
const SubmissionScan = require("../models/SubmissionScan");
const service = require("../services/submissionScanService");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

const router = express.Router();

// Called by Copyleaks. No login; the signed token in the URL proves it came from our submission.
router.post(
  "/webhook/:event/:scanId/:token",
  express.json({ limit: "10mb" }),
  asyncHandler(async (req, res) => {
    const { event, scanId, token } = req.params;
    if (!service.isValidToken(scanId, token)) throw new HttpError(404, "Not found.");
    if (event === "completed") {
      await SubmissionScan.updateOne({ scanId }, { $set: service.parseCompleted(req.body) });
    } else if (event === "error") {
      await SubmissionScan.updateOne({ scanId }, { $set: { status: "Failed", message: "The scanner could not process this file." } });
    }
    res.sendStatus(200);
  })
);

async function findMilestone(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid milestone id.");
  const milestone = await Milestone.findById(req.params.id);
  const isParticipant = milestone &&
    [String(milestone.studentId), String(milestone.employerId)].includes(req.user.userId);
  if (!isParticipant) throw new HttpError(404, "Assignment not found.");
  return milestone;
}

router.get("/milestones/:id", authMiddleware, asyncHandler(async (req, res) => {
  const milestone = await findMilestone(req);
  const storedFilename = milestone.submittedFile?.storedFilename;
  const scan = storedFilename
    ? await SubmissionScan.findOne({ milestoneId: milestone._id, storedFilename }).select("-scanId -storedFilename").lean()
    : null;
  res.json({ enabled: Boolean(service.provider()), scan });
}));

// Retry a failed scan, or scan a file submitted before the scanner was switched on.
router.post("/milestones/:id", authMiddleware, requireEmployer, asyncHandler(async (req, res) => {
  const milestone = await findMilestone(req);
  const file = milestone.submittedFile;
  if (!service.provider()) throw new HttpError(503, "The scanner is not configured.");
  if (!file?.storedFilename) throw new HttpError(409, "There is no submitted file to scan.");
  const current = await SubmissionScan.findOne({ milestoneId: milestone._id, storedFilename: file.storedFilename });
  if (current?.status === "Completed") throw new HttpError(409, "This file has already been scanned.");
  if (current?.status === "Pending" && Date.now() - current.updatedAt < service.waitMinutes() * 60000) {
    throw new HttpError(409, "A scan is already running.");
  }
  await service.startScan(milestone._id, file);
  res.status(202).json({ started: true });
}));

router.use(errorHandler);

module.exports = router;
