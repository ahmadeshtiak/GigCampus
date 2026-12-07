const mongoose = require("mongoose"); ////craeted login so that we can use user id in search & job posting [keep this version]

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },

    role: {
      type: String,
      enum: ["student", "employer"],
      default: "student",
    },

    university: {
      type: String,
      default: "BRAC University",
    },

    githubProfile: {
      username: String,
      repositories: [
        {
          name: String,
          description: String,
          url: String,
          language: String,
          stars: Number,
          forks: Number,
          createdAt: Date,
          updatedAt: Date,
        },
      ],
      topLanguages: [
        {
          language: String,
          count: Number,
        },
      ],
      commitHistory: [
        {
          repo: String,
          message: String,
          date: Date,
        },
      ],
      lastSyncedAt: Date,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
