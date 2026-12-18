const mongoose = require("mongoose");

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
    status: {
      type: String,
      enum: ["Pending", "Sent", "Student Confirmed", "Paid"],
      default: "Pending",
    },
    paymentReference: { type: String, trim: true, maxlength: 120 },
    sentAt: Date,
    studentConfirmedAt: Date,
    paidAt: Date,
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
