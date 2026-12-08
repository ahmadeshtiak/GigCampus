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
    },
    education: [educationSchema],
    skills: [String],
    projects: [projectSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model("CV", cvSchema);
