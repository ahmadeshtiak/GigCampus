// 23101106-Automated Invoicing — MODULE 3 / FEATURE 7. The MongoDB shape of ONE tax invoice /
// receipt: invoiceNumber, gross -> commission -> tax -> net, and who was paid for what.
// Amounts to tweak live: platformCommission and taxAmount.
const mongoose = require("mongoose");

const invoiceSchema = new mongoose.Schema(
  {
    // Uniqueness is declared once, as an explicit index at the bottom of this file.
    // Adding `unique: true` here as well makes mongoose log a duplicate-index warning.
    invoiceNumber: {
      type: String,
      required: true,
    },
    contractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contract",
    },
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Milestone",
    },
    employerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    gigId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Gig",
      required: true,
    },
    grossAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    platformCommission: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    taxAmount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    netAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      required: true,
      default: "BDT",
      uppercase: true,
    },
    paymentDate: {
      type: Date,
      required: true,
    },
    // 23101106-Automated Invoicing: the badge the Invoices page shows (pending / paid / cancelled).
    status: {
      type: String,
      enum: ["pending", "paid", "cancelled"],
      default: "paid",
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
  },
  { timestamps: true }
);

invoiceSchema.index({ employerId: 1, createdAt: -1 });
invoiceSchema.index({ studentId: 1, createdAt: -1 });
invoiceSchema.index({ invoiceNumber: 1 }, { unique: true });

module.exports = mongoose.model("Invoice", invoiceSchema);
