// 23101106-CV Builder — the MongoDB shape of one student's digital CV.
// One document per user (userId is unique). Every field the form has lives here:
// personalInfo, education[], skills[], projects[], customSections[] and template.
const mongoose = require("mongoose");

const educationSchema = new mongoose.Schema(
  {
    institution: String,
    degree: String,
    // MODULE 2 / FEATURE 3: Employers filter applicants by major.
    major: String,
    cgpa: String,
    startYear: String,
    endYear: String,
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    title: String,
    description: String,
    techStack: [String],
    liveLink: String,
  },
  { _id: false }
);

const cvSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    personalInfo: {
      fullName: String,
      email: String,
      phone: String,
      location: String,
      summary: String,
      website: String,
      linkedin: String,
      github: String,
      photo: { type: String, maxlength: 1400000 },
    },
    education: [educationSchema],
    skills: [String],
    projects: [projectSchema],
    trustScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
    },
    customSections: [
      {
        title: { type: String, trim: true, maxlength: 80 },
        content: { type: String, trim: true, maxlength: 5000 },
      },
    ],
    // 23101106-CV Builder: which CV template the student selected (the dropdown -> preview skin).
    // MODULE 1 / FEATURE 1 (freemium): which CV template the student selected.
    // Free accounts are limited to non-premium templates (constants/cvTemplates.js).
    template: {
      type: String,
      enum: ["classic", "modern", "executive", "compact"],
      default: "classic",
    },
    // Metadata for the last paid AI/profile-summary generation (provenance only).
    summaryMeta: {
      source: { type: String, enum: ["manual", "ai"], default: "manual" },
      generatedAt: Date,
      provider: { type: String, trim: true, maxlength: 40, default: "" },
      targetRole: { type: String, trim: true, maxlength: 120, default: "" },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("CV", cvSchema);
