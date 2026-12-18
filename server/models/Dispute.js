const mongoose = require("mongoose");

const disputeSchema = new mongoose.Schema(
  {
    ledgerEntryId: { type: mongoose.Schema.Types.ObjectId, ref: "LedgerEntry" },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    subject: { type: String, required: true, trim: true, maxlength: 160 },
    details: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: ["open", "resolved"], default: "open" },
    adminNote: { type: String, trim: true, maxlength: 2000, default: "" },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    resolvedAt: Date,
  },
  { timestamps: true }
);

disputeSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Dispute", disputeSchema);
