const mongoose = require("mongoose");

// Completion certificate [23201097]. One per hired application; its existence marks the gig as completed.
// Names and dates are snapshots, so later profile edits do not rewrite an issued certificate.
const certificateSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: "Application", required: true, unique: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    employerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    code: { type: String, required: true, unique: true },
    studentName: { type: String, required: true },
    smeName: { type: String, required: true },
    gigTitle: { type: String, required: true },
    startDate: { type: Date, required: true },
    completedAt: { type: Date, required: true },
    imageUrl: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Certificate", certificateSchema);
