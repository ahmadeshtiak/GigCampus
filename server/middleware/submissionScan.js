const Milestone = require("../models/Milestone");
const SubmissionScan = require("../models/SubmissionScan");
const { provider, waitMinutes, startScan } = require("../services/submissionScanService");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

// Starts a scan after a file submission succeeds. The student does not wait for it.
function autoScanSubmission(req, res, next) {
  res.on("finish", () => {
    if (!provider() || !req.file || res.statusCode >= 300) return;
    startScan(req.params.id, { storedFilename: req.file.filename, originalFilename: req.file.originalname })
      .catch((error) => console.error("[scan] could not start:", error.message));
  });
  next();
}

// Holds approval while the current file is still being scanned (up to COPYLEAKS_WAIT_MINUTES).
// Requesting a revision is always allowed, and a failed or slow scan never blocks for good.
const holdApprovalWhileScanning = asyncHandler(async (req, _res, next) => {
  if (!provider() || req.body?.status !== "Approved") return next();
  const milestone = await Milestone.findOne({ _id: req.params.id, employerId: req.user.userId }).select("submittedFile");
  if (!milestone?.submittedFile?.storedFilename) return next();
  const scan = await SubmissionScan.findOne({
    milestoneId: milestone._id,
    storedFilename: milestone.submittedFile.storedFilename,
    status: "Pending",
    updatedAt: { $gt: new Date(Date.now() - waitMinutes() * 60000) },
  });
  if (scan) throw new HttpError(409, "The authenticity scan is still running. Try approving again shortly.");
  next();
});

module.exports = { autoScanSubmission, holdApprovalWhileScanning };
