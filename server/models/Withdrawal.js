// MODULE 3 / FEATURE 5: a student's request to take money out of the wallet.
// The money leaves availableBalance immediately (it is held in pendingBalance) and is
// either paid out or released back if the request is rejected.
const mongoose = require("mongoose");

const { WITHDRAWAL_METHODS, WITHDRAWAL_STATUSES } = require("../constants/payments");

const withdrawalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, default: "BDT", uppercase: true, minlength: 3, maxlength: 3 },

    // Snapshot of where the money should go (from the student's payout details).
    method: { type: String, enum: WITHDRAWAL_METHODS, required: true },
    provider: { type: String, trim: true, maxlength: 100, required: true },
    accountHolder: { type: String, trim: true, maxlength: 120, required: true },
    accountNumber: { type: String, trim: true, maxlength: 120, required: true },
    routingNumber: { type: String, trim: true, maxlength: 80, default: "" },

    status: { type: String, enum: WITHDRAWAL_STATUSES, default: "Pending" },

    // Reference returned by the payout provider / bank transfer.
    payoutReference: { type: String, trim: true, maxlength: 120, default: "" },
    note: { type: String, trim: true, maxlength: 300, default: "" },

    requestedAt: { type: Date, default: Date.now },
    processedAt: Date,
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

withdrawalSchema.index({ userId: 1, createdAt: -1 });
withdrawalSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Withdrawal", withdrawalSchema);
