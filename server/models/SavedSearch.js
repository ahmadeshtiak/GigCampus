//saved searches backend files - database - F4-M1
//email notifications
const mongoose = require("mongoose");

const searchCriteriaSchema = new mongoose.Schema(
  {
    keywords: {
      type: String,
      trim: true,
      default: "",
    },

    skills: {
      type: [String],
      default: [],
    },

    jobTypes: {
      type: [String],
      default: [],
    },

    workModes: {
      type: [String],
      default: [],
    },

    experienceLevels: {
      type: [String],
      default: [],
    },

    minStipend: {
      type: Number,
      min: 0,
      default: null,
    },

    location: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { _id: false }
);

const savedSearchSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    criteria: {
      type: searchCriteriaSchema,
      default: () => ({}),
    },
   
    // Default email notification preference.
    // Default email notification on/off.
    emailAlertsEnabled: {
      type: Boolean,
      default: true, //Email Notificaion deafutl on/off - true/falsse
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

savedSearchSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("SavedSearch", savedSearchSchema);
