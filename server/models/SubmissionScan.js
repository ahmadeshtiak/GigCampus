const mongoose = require("mongoose");

// Plagiarism / AI scan of one submitted file [23201097].
// Kept in its own collection so the Milestone model does not change.
const submissionScanSchema = new mongoose.Schema(
  {
    milestoneId: { type: mongoose.Schema.Types.ObjectId, ref: "Milestone", required: true },
    storedFilename: { type: String, required: true },
    scanId: { type: String, required: true, unique: true },
    provider: { type: String, enum: ["copyleaks", "mock"], required: true },
    status: { type: String, enum: ["Pending", "Completed", "Failed", "Skipped"], default: "Pending" },
    similarity: { type: Number, default: null }, // % of words found elsewhere
    aiPercent: { type: Number, default: null }, // % flagged as AI-written
    aiChecked: { type: Boolean, default: false },
    sources: [{ _id: false, title: String, url: String, matchedWords: Number }],
    message: { type: String, default: "" },
    sandbox: { type: Boolean, default: false },
  },
  { timestamps: true }
);

submissionScanSchema.index({ milestoneId: 1, storedFilename: 1 }, { unique: true });

module.exports = mongoose.model("SubmissionScan", submissionScanSchema);
