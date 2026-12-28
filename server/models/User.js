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

    // MODULE 1 / FEATURE 1 (freemium): Subscription for the paid "Student Pro" tier.
    // Students start on the free tier; `plan: "pro"` only unlocks premium features while
    // `status` is "active" and `currentPeriodEnd` is in the future (see utils/subscription.js).
    subscription: {
      plan: { type: String, enum: ["free", "pro"], default: "free" },
      status: {
        type: String,
        enum: ["none", "active", "cancelled", "expired"],
        default: "none",
      },
      billingCycle: { type: String, enum: ["monthly", "annual"], default: "monthly" },
      startedAt: Date,
      currentPeriodEnd: Date,
      cancelledAt: Date,
      lastPaymentReference: { type: String, trim: true, maxlength: 120, default: "" },
      history: [
        {
          _id: false,
          action: { type: String, trim: true, maxlength: 40 },
          plan: { type: String, trim: true, maxlength: 20 },
          billingCycle: { type: String, trim: true, maxlength: 20 },
          at: { type: Date, default: Date.now },
          note: { type: String, trim: true, maxlength: 200, default: "" },
        },
      ],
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
      // ---- Freemium / M1.2: GitHub Portfolio Sync ----
      // The personal access token is never stored: Pro auto-refresh reads public data only.
      publicRepos: Number,
      followers: Number,
      totalRepositories: Number,
      // How many repositories are stored, and the cap that applied when syncing.
      repoCount: Number,
      repoLimit: { type: Number, default: null },
      // Pro badges/behaviour: "Verified Coder" and auto-updating commit stats.
      verifiedCoder: { type: Boolean, default: false },
      statsUpdatedAt: Date,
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
