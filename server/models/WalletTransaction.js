// MODULE 3 / FEATURE 5: every wallet movement, in order, with a running balance.
// A payment credit is unique per payment (see the index below), so a retried release
// can never credit the same milestone twice.
const mongoose = require("mongoose");

const WALLET_TRANSACTION_TYPES = [
  "payment_credit", // milestone payment released (gross - commission)
  "withdrawal_hold", // student requested a withdrawal (money leaves available)
  "withdrawal_paid", // payout completed
  "withdrawal_released", // rejected/cancelled withdrawal, money returns to available
  "adjustment", // manual correction by an administrator
];

const walletTransactionSchema = new mongoose.Schema(
  {
    walletId: { type: mongoose.Schema.Types.ObjectId, ref: "Wallet", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    type: { type: String, enum: WALLET_TRANSACTION_TYPES, required: true },

    // Signed change to availableBalance: credits are positive, debits negative.
    amount: { type: Number, required: true },

    // Payment credits record the full breakdown.
    grossAmount: { type: Number, min: 0 },
    commissionAmount: { type: Number, min: 0 },

    balanceAfter: { type: Number, required: true, min: 0 },

    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "Payment" },
    milestoneId: { type: mongoose.Schema.Types.ObjectId, ref: "Milestone" },
    gigId: { type: mongoose.Schema.Types.ObjectId, ref: "Gig" },
    withdrawalId: { type: mongoose.Schema.Types.ObjectId, ref: "Withdrawal" },

    reference: { type: String, trim: true, maxlength: 120, default: "" },
    description: { type: String, trim: true, maxlength: 240, default: "" },
    currency: { type: String, default: "BDT", uppercase: true, minlength: 3, maxlength: 3 },
  },
  { timestamps: true }
);

// One credit per payment: the guarantee that automatic release is idempotent.
walletTransactionSchema.index(
  { paymentId: 1, type: 1 },
  { unique: true, partialFilterExpression: { type: "payment_credit", paymentId: { $exists: true } } }
);

walletTransactionSchema.index({ userId: 1, createdAt: -1 });
walletTransactionSchema.index({ walletId: 1, createdAt: -1 });

module.exports = mongoose.model("WalletTransaction", walletTransactionSchema);
module.exports.WALLET_TRANSACTION_TYPES = WALLET_TRANSACTION_TYPES;
