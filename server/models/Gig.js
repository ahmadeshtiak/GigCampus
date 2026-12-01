const mongoose = require("mongoose");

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

    // Connects the gig to the employer who posted it.
    employerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Determines whether the gig is currently available for students.
    status: {
      type: String,
      enum: ["open", "closed"],
      default: "open",
    },
  },
  {
    timestamps: true,
  }
);

// Helps retrieve available gigs efficiently when students search for opportunities.
gigSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Gig", gigSchema);
