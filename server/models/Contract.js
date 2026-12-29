// MODULE 3 / FEATURE 3
// Digital Contract Management [23101024]
//Limit Project Title to 100 characters src-features-contracts-jsx + backend - server-controllers-contractcontrollers.js + server-models-contacts
//add new field 1 - Add Project Location field 1-4 + database server-models-contract.js +pdf server-services-contractpdfservice

const mongoose = require("mongoose");

const { Schema } = mongoose;

// Payment amounts are stored in minor currency units.
// For BDT, 100 poisha = 1 taka.
{/* //add a new field in payment 7 - copy title + {/*maxlength: 200, and default: "",*/}
const paymentScheduleSchema = new Schema({
  title: { 
    type: String,
    required: true,
    trim: true,
  },
  dueDate: {
    type: Date,
    required: true,
  },
  amountMinor: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isSafeInteger,
  },
});

// Records contract revision suggestions from both parties.
const suggestionSchema = new Schema({
  authorId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  authorRole: {
    type: String,
    enum: ["student", "employer"],
    required: true,
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 3000,
  },
  revision: {
    type: Number,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  resolvedAt: {
    type: Date,
    default: null,
  },
});

// Stores the uploaded signature and agreement confirmation.
const signatureSchema = new Schema(
  {
    fileId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
    revision: {
      type: Number,
      required: true,
    },
  },
  { _id: false }
);

const contractSchema = new Schema(
  {
    // Links the contract to an existing hired application.
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "Application",
      required: true,
      unique: true,
    },

    gigId: {
      type: Schema.Types.ObjectId,
      ref: "Gig",
      required: true,
    },

    employerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    studentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    projectTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,  //Limit Project Title to 100 characters 3
    },

    ////Add Project Location field 5
    /*projectLocation: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    }, */

    projectDetails: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20000,
    },

    totalAmountMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    currency: {
      type: String,
      default: "BDT",
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
    },

    deadline: {
      type: Date,
      required: true,
    },

    terms: {
      type: String,
      trim: true,
      maxlength: 20000,
      default: "",
    },

    // Contract payment schedule for future payment integration.
    paymentSchedule: {
      type: [paymentScheduleSchema],
      default: [],
    },

    status: {
      type: String,
      enum: [
        "Draft",
        "Under Review",
        "Changes Requested",
        "Awaiting Confirmation",
        "Finalizing",
        "Finalized",
      ],
      default: "Draft",
    },

    // Prevents confirmation of an outdated contract.
    revision: {
      type: Number,
      default: 1,
      min: 1,
    },

    suggestions: {
      type: [suggestionSchema],
      default: [],
    },

    employerSignature: {
      type: signatureSchema,
      default: null,
    },

    studentSignature: {
      type: signatureSchema,
      default: null,
    },

    // Reference to securely stored finalized PDF.
    pdfFileId: {
      type: Schema.Types.ObjectId,
      default: null,
    },

    finalizedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

contractSchema.index({ employerId: 1, createdAt: -1 });
contractSchema.index({ studentId: 1, createdAt: -1 });

module.exports = mongoose.model("Contract", contractSchema);