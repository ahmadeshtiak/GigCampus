const mongoose = require("mongoose");
const E = require("../constants/gigEnums");

// Defines the structure of gig information that will be stored in MongoDB [by -23101024]
const gigSchema = new mongoose.Schema(
  {
    // Stores the title of the gig or internship.
    title: {
      type: String,
      required: true,
      trim: true,
    },

    // Stores the detailed description of the gig.
    description: {
      type: String,
      required: true,
      trim: true,
    },

    // Stores the skills required for the gig, such as React, Python or JavaScript.
    skills: {
      type: [String],
      default: [],
    },

    // Stores the job type, such as Internship, Part-time or Project-based.
    jobType: {
      type: String,
      required: true,
      trim: true,
    },

    // Stores the work arrangement, such as Remote, Hybrid or On-site.
    workMode: {
      type: String,
      required: true,
      trim: true,
    },

    // Stores the experience level required for the gig.
    experienceLevel: {
      type: String,
      required: true,
      trim: true,
    },

    // Stores the minimum stipend offered for the gig.
    stipend: {
      type: Number,
      required: true,
      min: 0,
    },

    // Stores the location where the gig is available.
    location: {
      type: String,
      trim: true,
      default: "",
    },

    // ---- Added by Feature 3 (gig posting + AI Job Description Enhancer). All optional, so existing gigs stay valid. ----

    // Company name shown on the posting and in alert emails.
    companyName: { type: String, trim: true, maxlength: 120 },

    // One-sentence summary for search result cards (written by the AI enhancer, editable by the employer).
    shortDescription: { type: String, trim: true, maxlength: 300 },

    coverImage: { type: String, maxlength: 550000 },

    category: { type: String, enum: E.CATEGORIES },

    tags: { type: [String], default: [] },

    // Fixed gigs use stipend + paymentPeriod. Negotiable / Unpaid gigs store stipend 0 (see utils/gigRules.js).
    compensationType: { type: String, enum: E.COMPENSATION_TYPES, default: "Fixed" },

    paymentPeriod: { type: String, enum: E.PAYMENT_PERIODS },

    currency: { type: String, default: "BDT", uppercase: true, trim: true, minlength: 3, maxlength: 3 },

    duration: { type: String, trim: true, maxlength: 60 },

    vacancies: { type: Number, default: 1, min: 1, max: 1000 },

    applicationDeadline: { type: Date },

    // Set once, when the gig first becomes "open".
    publishedAt: { type: Date, default: null },

    // Connects the gig to the employer who posted it.
    employerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Determines whether the gig is currently available for students.
    status: {
      type: String,
      // "open" and "closed" were the original values; Feature 3 adds draft / paused / filled.
      // Feature 4 only ever searches status "open", so drafts and paused gigs are invisible to students.
      enum: E.GIG_STATUSES,
      default: "open",
    },
  },
  {
    timestamps: true,
  }
);

// Helps retrieve available gigs efficiently when students search for opportunities.
gigSchema.index({ status: 1, createdAt: -1 });

// Employer dashboard (Feature 3): "my postings", newest first.
gigSchema.index({ employerId: 1, createdAt: -1 });

module.exports = mongoose.model("Gig", gigSchema);
