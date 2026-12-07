
const mongoose = require("mongoose");

const APPLICATION_STATUSES = [
  "Applied",
  "Shortlisted",
  "Interviewing",
  "Hired",
  "Rejected",
];

const applicationSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    gigId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Gig",
      required: true,
    },

    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: "Applied",
    },

    // ---- Module 2 / Feature 2: ATS Matching Algorithm ----

    // AI-generated compatibility score (0-100).
    matchScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    // Short explanation of the applicant's compatibility.
    matchExplanation: {
      type: String,
      default: "",
    },

    // Skills matching the employer's requirements.
    matchedSkills: {
      type: [String],
      default: [],
    },

    // Required skills missing from the student's profile.
    missingSkills: {
      type: [String],
      default: [],
    },

    // Date when AI matching was performed.
    matchEvaluatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

applicationSchema.index({ studentId: 1, gigId: 1 }, { unique: true });
applicationSchema.index({ gigId: 1, createdAt: -1 });

// ATS ranking: highest match scores first.
applicationSchema.index({ gigId: 1, matchScore: -1 });

module.exports = mongoose.model("Application", applicationSchema);
module.exports.APPLICATION_STATUSES = APPLICATION_STATUSES;
