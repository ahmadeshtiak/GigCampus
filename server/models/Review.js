const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    contractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contract",
      required: true,
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reviewerRole: {
      type: String,
      enum: ["student", "employer"],
      required: true,
    },
    reviewedId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

// Compound index to ensure each party can review once per contract
reviewSchema.index({ contractId: 1, reviewerId: 1 }, { unique: true });
reviewSchema.index({ reviewedId: 1, createdAt: -1 });
reviewSchema.index({ contractId: 1 });

module.exports = mongoose.model("Review", reviewSchema);
