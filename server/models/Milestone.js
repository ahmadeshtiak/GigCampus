const mongoose = require("mongoose");

const MILESTONE_STATUSES = [
  "Pending",
  "Submitted",
  "Approved",
  "Revision Requested",
];

const milestoneSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    dueDate: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: MILESTONE_STATUSES,
      default: "Pending",
    },

    submittedFile: {
      originalFilename: {
        type: String,
      },
      fileUrl: {
        type: String,
      },
      uploadedAt: {
        type: Date,
      },
    },

    employerFeedback: {
      type: String,
      trim: true,
    },

    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Application",
      required: true,
    },

    gigId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Gig",
      required: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    employerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

milestoneSchema.index({ applicationId: 1, createdAt: 1 });
milestoneSchema.index({ studentId: 1, status: 1 });
milestoneSchema.index({ employerId: 1, status: 1 });

module.exports = mongoose.model("Milestone", milestoneSchema);
module.exports.MILESTONE_STATUSES = MILESTONE_STATUSES;
