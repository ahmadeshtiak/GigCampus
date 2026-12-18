const mongoose = require("mongoose");

const MILESTONE_STATUSES = [
  "Pending",
  "Submitted",
  "Approved",
  "Revision Requested",
];

const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    dueDate: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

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

    sequence: { type: Number, min: 1 },

    paymentAmount: { type: Number, min: 0, max: 100000000, default: 0 },

    subtasks: { type: [subtaskSchema], default: [] },

    submissionNote: { type: String, trim: true, maxlength: 2000, default: "" },

    status: {
      type: String,
      enum: MILESTONE_STATUSES,
      default: "Pending",
    },

    submittedFile: {
      originalFilename: {
        type: String,
      },
      storedFilename: {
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
milestoneSchema.index(
  { applicationId: 1, sequence: 1 },
  { unique: true, partialFilterExpression: { sequence: { $type: "number" } } }
);
milestoneSchema.index({ studentId: 1, status: 1 });
milestoneSchema.index({ employerId: 1, status: 1 });

module.exports = mongoose.model("Milestone", milestoneSchema);
module.exports.MILESTONE_STATUSES = MILESTONE_STATUSES;
