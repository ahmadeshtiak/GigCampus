const mongoose = require("mongoose");

const { PAYMENT_STATUSES } = require("../constants/payments");

const paymentSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["milestone", "monthly"], required: true },
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Milestone",
      required: function milestonePaymentRequiresMilestone() {
        return this.type === "milestone";
      },
    },
    periodStart: {
      type: Date,
      required: function monthlyPaymentRequiresPeriod() {
        return this.type === "monthly";
      },
    },
    periodEnd: {
      type: Date,
      required: function monthlyPaymentRequiresPeriodEnd() {
        return this.type === "monthly";
      },
    },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: "Application", required: true },
    gigId: { type: mongoose.Schema.Types.ObjectId, ref: "Gig", required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    employerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true, min: 0.01, max: 100000000 },
    currency: { type: String, required: true, default: "BDT", uppercase: true },
    // Pending -> Processing (gateway checkout created) -> Paid, or the original
    // manual path Pending -> Sent -> Student Confirmed -> Paid.
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "Pending",
    },
    paymentReference: { type: String, trim: true, maxlength: 120 },
    sentAt: Date,
    studentConfirmedAt: Date,
    paidAt: Date,

    // ---- MODULE 3 / FEATURE 5: automatic gateway release + commission split ----

    // Where the payable amount came from: the finalized contract schedule or the milestone itself.
    amountSource: { type: String, enum: ["contract", "milestone"], default: "milestone" },
    contractId: { type: mongoose.Schema.Types.ObjectId, ref: "Contract" },

    // Gateway used for the automatic release (mock / sslcommerz / stripe / bkash).
    gatewayProvider: { type: String, trim: true, maxlength: 20 },
    gatewayReference: { type: String, trim: true, maxlength: 120 },
    checkoutUrl: { type: String, trim: true, maxlength: 600, default: "" },
    gatewayStatus: { type: String, enum: ["pending", "succeeded", "failed", ""], default: "" },
    gatewayReleasedAt: Date,

    // Platform commission deducted when the payment was released.
    commissionRate: { type: Number, min: 0, max: 0.5 },
    commissionAmount: { type: Number, min: 0 },
    netAmount: { type: Number, min: 0 },
  },
  { timestamps: true }
);

paymentSchema.index(
  { milestoneId: 1 },
  { unique: true, partialFilterExpression: { type: "milestone", milestoneId: { $exists: true } } }
);
paymentSchema.index(
  { applicationId: 1, periodStart: 1 },
  { unique: true, partialFilterExpression: { type: "monthly" } }
);
paymentSchema.index({ employerId: 1, status: 1, createdAt: -1 });
paymentSchema.index({ studentId: 1, createdAt: -1 });
paymentSchema.index(
  { employerId: 1, paymentReference: 1 },
  { unique: true, partialFilterExpression: { paymentReference: { $type: "string" } } }
);

module.exports = mongoose.model("Payment", paymentSchema);
