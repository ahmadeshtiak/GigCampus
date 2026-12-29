//saved searches backend files - database - F4-M1
//email notifications
//to make fields required/must enter fields inputs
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
      //required: true, then it becomes a must required field, must enter field
    },
  },
  { _id: false }
);

const savedSearchSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true, //add this to any thing below to make then required fields after editing src - saved serches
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
