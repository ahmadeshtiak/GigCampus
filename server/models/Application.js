//Change ATS summary maximum length 2
const mongoose = require("mongoose");

// 23101106-Application Kanban Board — the DATABASE half of the Kanban columns.
// If a new column name is added in the frontend but NOT here, MongoDB rejects the save with
// a validation error, because this enum is the only legal value list for `status`.
// MODULE 2 / FEATURE 1: These statuses are the columns in the student's application Kanban board.
const APPLICATION_STATUSES = [
  "Applied",
  "Shortlisted",
  "Interviewing",
  "Hired",
  "Rejected",
];

const applicationSchema = new mongoose.Schema(
  {
    // MODULE 2 / FEATURE 1: Link each application to its student and gig, and keep the current board column.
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

    // 23101106-Application Kanban Board: this single field decides which Kanban column a card
    // appears in. The employer changes it, the student board only reads it.
    // MODULE 2 / FEATURE 1: This value decides which Kanban column contains the application.
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: "Applied",
    },

    hiredAt: { type: Date, default: null },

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

    // ---- Freemium / M2.2: which engine produced the score ----
    // "keyword" = free plan (tag overlap count only), "llm" = SME Pro semantic score.
    matchEngine: {
      type: String,
      enum: ["none", "keyword", "llm"],
      default: "none",
    },

    // Number of the employer's tags/skills that appear in the applicant's CV (free plan).
    keywordOverlapCount: { type: Number, default: 0 },
    keywordOverlapTotal: { type: Number, default: 0 },

    // Two-sentence candidate summary written by the LLM (SME Pro only).
    matchSummary: { type: String, default: "", maxlength: 600 }, ////Change ATS summary maximum length 2


    // ---- Module 2 / Feature 3: Employer dashboard ----

    // The employer's rating of this candidate after the work is done (hired applications only).
    // Other employers see only the candidate's average across these ratings, never the comment.
    rating: {
      score: { type: Number, min: 1, max: 5, default: null },
      comment: { type: String, trim: true, maxlength: 500, default: "" },
      ratedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

// MODULE 2 / FEATURE 1: Enforce one application per student and gig.
applicationSchema.index({ studentId: 1, gigId: 1 }, { unique: true });
// MODULE 2 / FEATURE 1: Index applications by gig and creation time.
applicationSchema.index({ gigId: 1, createdAt: -1 });

// ATS ranking: highest match scores first.
applicationSchema.index({ gigId: 1, matchScore: -1 });
applicationSchema.index({ gigId: 1, status: 1, hiredAt: 1 });

module.exports = mongoose.model("Application", applicationSchema);
module.exports.APPLICATION_STATUSES = APPLICATION_STATUSES;
