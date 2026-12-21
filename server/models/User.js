const mongoose = require("mongoose");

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
      required: function passwordRequired() {
        return !["google", "phone"].includes(this.authProvider);
      },
      minlength: 8,
      select: false,
    },

    authProvider: {
      type: String,
      enum: ["password", "phone", "google"],
      default: "password",
    },

    googleId: { type: String, unique: true, sparse: true, select: false },
    phone: { type: String, unique: true, sparse: true, trim: true },
    tokenVersion: { type: Number, default: 0 },

    role: {
      type: String,
      enum: ["student", "employer", "admin"],
      default: "student",
    },

    university: {
      type: String,
      default: "BRAC University",
      trim: true,
    },

    profile: {
      headline: { type: String, trim: true, maxlength: 120, default: "" },
      bio: { type: String, trim: true, maxlength: 2000, default: "" },
      location: { type: String, trim: true, maxlength: 120, default: "" },
      website: { type: String, trim: true, maxlength: 240, default: "" },
      linkedin: { type: String, trim: true, maxlength: 240, default: "" },
      avatarUrl: { type: String, default: "" },
      companyName: { type: String, trim: true, maxlength: 160, default: "" },
      businessAddress: { type: String, trim: true, maxlength: 500, default: "" },
      taxId: { type: String, trim: true, maxlength: 80, default: "" },
      payoutDetails: {
        method: { type: String, enum: ["bank", "mobile_wallet", ""], default: "" },
        provider: { type: String, trim: true, maxlength: 100, default: "" },
        accountHolder: { type: String, trim: true, maxlength: 120, default: "" },
        accountNumber: { type: String, trim: true, maxlength: 120, default: "" },
        routingNumber: { type: String, trim: true, maxlength: 80, default: "" },
      },
    },

    verification: {
      status: {
        type: String,
        enum: ["not_submitted", "pending", "verified", "rejected"],
        default: "not_submitted",
      },
      documentType: { type: String, enum: ["university_id", "trade_license"] },
      documentPath: { type: String, select: false },
      submittedAt: Date,
      reviewedAt: Date,
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      reviewNote: { type: String, maxlength: 500, default: "" },
    },

    isBanned: { type: Boolean, default: false },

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
