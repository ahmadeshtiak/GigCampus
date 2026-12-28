// MODULE 3 / FEATURE 5: a student's withdrawable wallet.
// One wallet per student. Released milestone payments are credited here after the
// platform commission is deducted, and withdrawals are paid out from this balance.
const mongoose = require("mongoose");

const walletSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    currency: { type: String, default: "BDT", uppercase: true, trim: true, minlength: 3, maxlength: 3 },

    // Money the student can withdraw right now.
    availableBalance: { type: Number, default: 0, min: 0 },

    // Money locked by withdrawal requests that are not paid yet.
    pendingBalance: { type: Number, default: 0, min: 0 },

    // Lifetime counters, for the wallet summary card.
    lifetimeCredited: { type: Number, default: 0, min: 0 },
    lifetimeCommission: { type: Number, default: 0, min: 0 },
    lifetimeWithdrawn: { type: Number, default: 0, min: 0 },

    lastCreditedAt: Date,
    lastWithdrawnAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model("Wallet", walletSchema);
