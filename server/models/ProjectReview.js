// MODULE 3 / FEATURE 6: Two-way rating & review.
//
// One Review document per party per finished project:
//   direction "employer_to_student"  -> the SME rates the student who worked for them
//   direction "student_to_employer"  -> the student rates the SME they worked for
//
// Reviews are only accepted once the project has concluded (every payment for the
// application is Paid - see utils/trustScore.js) and they aggregate into a public
// Trust Score on the student's CV and on the employer's company page.
const mongoose = require("mongoose");

const REVIEW_DIRECTIONS = ["employer_to_student", "student_to_employer"];

const categoryScore = {
  type: Number,
  min: 1,
  max: 5,
  default: null,
};

const reviewSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Application",
      required: true,
    },
    gigId: { type: mongoose.Schema.Types.ObjectId, ref: "Gig", required: true },

    direction: { type: String, enum: REVIEW_DIRECTIONS, required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    authorRole: { type: String, enum: ["employer", "student"], required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    subjectRole: { type: String, enum: ["employer", "student"], required: true },

    score: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, trim: true, maxlength: 1000, default: "" },

    // Optional structured answers of the review form (all 1-5, null when skipped).
    categories: {
      communication: categoryScore,
      quality: categoryScore,
      timeliness: categoryScore,
      professionalism: categoryScore,
    },

    // "Would you hire this student again? / Would you work with this SME again?"
    wouldWorkAgain: { type: Boolean, default: null },

    // Admin moderation: hide a review without deleting the audit trail.
    status: { type: String, enum: ["published", "hidden"], default: "published" },
    hiddenReason: { type: String, trim: true, maxlength: 300, default: "" },

    // Snapshot of who wrote it, so a public page never needs to join the user document.
    authorSnapshot: {
      displayName: { type: String, trim: true, maxlength: 160, default: "" },
      subtitle: { type: String, trim: true, maxlength: 160, default: "" },
    },
    projectSnapshot: {
      title: { type: String, trim: true, maxlength: 160, default: "" },
      companyName: { type: String, trim: true, maxlength: 160, default: "" },
      completedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

// One review from each side per project.
reviewSchema.index({ applicationId: 1, direction: 1 }, { unique: true });
// Trust Score aggregation for one subject.
reviewSchema.index({ subjectId: 1, status: 1, createdAt: -1 });
reviewSchema.index({ authorId: 1, createdAt: -1 });

// MODULE 3 / FEATURE 6: two-way project reviews.
//
// The plain "reviews" collection belongs to MODULE 3 / FEATURE 5 (contract reviews: a `contractId`,
// `reviewerId`, `reviewedId`, `rating` shape with its own unique index). To keep the two features
// independent - and to avoid inheriting that unique index - these project reviews are stored in
// their own collection under their own model name.
module.exports = mongoose.model("ProjectReview", reviewSchema, "talent_reviews");
module.exports.REVIEW_DIRECTIONS = REVIEW_DIRECTIONS;
