// 23101106-Automated Invoicing — the SECOND half of MODULE 3 / FEATURE 7: the student's
// finalized earnings ledger line. One row = one released payment, with a receipt number and a
// frozen snapshot of the buyer/seller details so an old receipt never changes later.
const mongoose = require("mongoose");

const ledgerEntrySchema = new mongoose.Schema(
  {
    receiptNumber: { type: String, required: true, unique: true },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "Payment" },
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Milestone",
      required: function milestoneIdRequired() {
        return !this.paymentId;
      },
    },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Application",
      required: true,
    },
    gigId: { type: mongoose.Schema.Types.ObjectId, ref: "Gig", required: true },
    employerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, required: true, default: "BDT", uppercase: true },
    paymentReference: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 240 },
    releasedAt: { type: Date, required: true, default: Date.now },
    receiptSnapshot: {
      sellerName: { type: String, required: true },
      sellerAddress: { type: String, default: "" },
      sellerTaxId: { type: String, default: "" },
      buyerName: { type: String, required: true },
      buyerAddress: { type: String, default: "" },
      buyerTaxId: { type: String, default: "" },
      studentName: { type: String, required: true },
    },
  },
  { timestamps: true }
);

ledgerEntrySchema.index({ studentId: 1, releasedAt: -1 });
ledgerEntrySchema.index({ employerId: 1, releasedAt: -1 });
ledgerEntrySchema.index({ employerId: 1, paymentReference: 1 }, { unique: true });
ledgerEntrySchema.index({ paymentId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("LedgerEntry", ledgerEntrySchema);
