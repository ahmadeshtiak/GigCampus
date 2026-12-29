const mongoose = require("mongoose");
const Application = require("../models/Application");
const Gig = require("../models/Gig");
const LedgerEntry = require("../models/LedgerEntry");
const Milestone = require("../models/Milestone");
const Payment = require("../models/Payment");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const { ensureMilestonePayment } = require("../services/paymentService");
const { completePayment, releasePaymentAutomatically, confirmGatewayPayment } = require("../services/paymentReleaseService");
const { getCompletedMonthlyPeriods } = require("../utils/monthlyPaymentSchedule");

const rejectLegacyPaymentRelease = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid milestone id.");
  throw new HttpError(409, "Payments now require employer transfer, student receipt confirmation, and employer finalization.");
});

const createMonthlyPaymentObligations = asyncHandler(async (req, res) => {
    const gigIds = await Gig.distinct("_id", { employerId: req.user.userId });
    const applications = await Application.find({ gigId: { $in: gigIds }, status: "Hired" })
      .select("gigId studentId hiredAt")
      .populate({ path: "gigId", select: "title stipend currency compensationType paymentPeriod employerId" })
      .lean();
    const now = new Date();

    for (const application of applications) {
      const gig = application.gigId;
      if (
        !gig ||
        String(gig.employerId) !== req.user.userId ||
        gig.compensationType !== "Fixed" ||
        gig.paymentPeriod !== "Monthly" ||
        gig.stipend <= 0
      ) continue;

      let hiredAt = application.hiredAt;
      if (!hiredAt) {
        const hireRecord = await Application.findOneAndUpdate(
          { _id: application._id, hiredAt: null },
          { $set: { hiredAt: now } },
          { new: true, projection: { hiredAt: 1 } }
        ).lean();
        hiredAt = hireRecord?.hiredAt || (await Application.findById(application._id).select("hiredAt").lean())?.hiredAt || now;
      }

      for (const period of getCompletedMonthlyPeriods(hiredAt, now)) {
        try {
          await Payment.updateOne(
            { type: "monthly", applicationId: application._id, periodStart: period.periodStart },
            {
              $setOnInsert: {
                type: "monthly",
                periodStart: period.periodStart,
                periodEnd: period.periodEnd,
                applicationId: application._id,
                gigId: gig._id,
                studentId: application.studentId,
                employerId: req.user.userId,
                amount: gig.stipend,
                currency: gig.currency || "BDT",
                status: "Pending",
              },
            },
            { upsert: true, runValidators: true }
          );
        } catch (error) {
          if (error.code !== 11000) throw error;
        }
      }
    }

    const approvedMilestones = await Milestone.find({
      employerId: req.user.userId,
      status: "Approved",
      paymentAmount: { $gt: 0 },
    });
    for (const milestone of approvedMilestones) {
      await ensureMilestonePayment(milestone);
    }

    const payments = await Payment.find({ employerId: req.user.userId, status: { $ne: "Paid" } })
      .populate("gigId", "title")
      .populate("milestoneId", "title")
      .populate("applicationId", "hiredAt")
      .populate("studentId", "name profile.payoutDetails")
      .sort({ createdAt: 1 })
      .lean();
    res.json({ payments });
});

const getStudentPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ studentId: req.user.userId })
    .populate("gigId", "title")
    .populate("milestoneId", "title")
    .populate("employerId", "name")
    .sort({ createdAt: -1 })
    .lean();
  res.json({ payments });
});

const getEmployerPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ employerId: req.user.userId, status: { $ne: "Paid" } })
    .populate("gigId", "title")
    .populate("milestoneId", "title")
    .populate("applicationId", "hiredAt")
    .populate("studentId", "name profile.payoutDetails")
    .sort({ createdAt: 1 })
    .lean();
  res.json({ payments });
});

const markPaymentSent = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const paymentReference = typeof req.body?.paymentReference === "string"
    ? req.body.paymentReference.trim()
    : "";
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid payment id.");
  if (paymentReference.length < 3 || paymentReference.length > 120) {
    throw new HttpError(400, "Enter a bank or payment-provider reference (3-120 characters).");
  }
  const payment = await Payment.findOne({ _id: id, employerId: req.user.userId });
  if (!payment) throw new HttpError(404, "Payment not found.");
  if (payment.status !== "Pending") throw new HttpError(409, "Only pending payments can be marked sent.");
  const student = await User.findById(payment.studentId).select("profile.payoutDetails");
  const payout = student?.profile?.payoutDetails;
  if (!["bank", "mobile_wallet"].includes(payout?.method) || !payout.provider || !payout.accountHolder || !payout.accountNumber) {
    throw new HttpError(409, "The student must add payout details to their profile before payment can be marked sent.");
  }
  if (await LedgerEntry.exists({ employerId: req.user.userId, paymentReference })) {
    throw new HttpError(409, "This payment reference is already recorded.");
  }
  try {
    const updatedPayment = await Payment.findOneAndUpdate(
      { _id: payment._id, employerId: req.user.userId, status: "Pending" },
      { $set: { status: "Sent", paymentReference, sentAt: new Date() } },
      { new: true, runValidators: true }
    );
    if (!updatedPayment) throw new HttpError(409, "This payment is no longer pending.");
    res.json({ payment: updatedPayment });
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, "This payment reference is already in use.");
    throw error;
  }
});

const confirmPaymentReceived = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid payment id.");
  const payment = await Payment.findOne({ _id: id, studentId: req.user.userId });
  if (!payment) throw new HttpError(404, "Payment not found.");
  if (payment.status !== "Sent") throw new HttpError(409, "Only payments marked sent can be confirmed.");
  const updatedPayment = await Payment.findOneAndUpdate(
    { _id: payment._id, studentId: req.user.userId, status: "Sent" },
    { $set: { status: "Student Confirmed", studentConfirmedAt: new Date() } },
    { new: true, runValidators: true }
  );
  if (!updatedPayment) throw new HttpError(409, "This payment is no longer awaiting confirmation.");
  res.json({ payment: updatedPayment });
});

// MODULE 3 / FEATURE 5: one implementation for "this payment is complete" — it writes the
// receipt, deducts the platform commission and credits the student's wallet.
const finishPayment = async (payment, { reference, provider } = {}) => completePayment(payment, {
  reference: reference || payment.paymentReference,
  provider: provider || payment.gatewayProvider,
});

const finalizePayment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid payment id.");
  const payment = await Payment.findOne({ _id: id, employerId: req.user.userId });
  if (!payment) throw new HttpError(404, "Payment not found.");
  if (!["Student Confirmed", "Paid"].includes(payment.status)) {
    throw new HttpError(409, "The student must confirm receipt before you finalize this payment.");
  }

  const result = await finishPayment(payment);

  res.json({ payment: result.payment, entry: result.entry, wallet: result.wallet });
});

// Employer retry: release a pending/failed milestone payment through the gateway again.
const releasePayment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid payment id.");

  const payment = await Payment.findOne({ _id: id, employerId: req.user.userId });
  if (!payment) throw new HttpError(404, "Payment not found.");
  if (payment.status === "Paid") throw new HttpError(409, "This payment was already released.");
  if (["Sent", "Student Confirmed"].includes(payment.status)) {
    throw new HttpError(409, "This payment is already being settled manually.");
  }

  const result = await releasePaymentAutomatically(payment);

  res.json({
    payment: result.payment,
    requiresConfirmation: Boolean(result.requiresConfirmation),
    checkoutUrl: result.checkoutUrl || "",
    walletCredit: result.credited ? {
      gross: result.breakdown.gross,
      commission: result.breakdown.commission,
      net: result.breakdown.net,
      availableBalance: result.wallet?.availableBalance,
    } : null,
  });
});

// Gateway callback / webhook. Providers call this after the payer finishes checkout.
// The reference is always re-verified with the provider before any money moves.
const gatewayCallback = asyncHandler(async (req, res) => {
  const paymentId = req.body?.paymentId || req.query?.paymentId;
  const provider = req.body?.provider || req.query?.provider;
  const outcome = req.body?.result || req.query?.result;

  if (!mongoose.isValidObjectId(paymentId)) throw new HttpError(400, "Invalid payment id.");
  const payment = await Payment.findById(paymentId);
  if (!payment) throw new HttpError(404, "Payment not found.");

  if (outcome === "cancelled" || outcome === "failed") {
    payment.gatewayStatus = "failed";
    payment.status = "Failed";
    await payment.save();
    return res.json({ payment, cancelled: true });
  }

  const reference = req.body?.gatewayReference || req.body?.val_id || req.body?.session_id || req.body?.paymentID || req.query?.gatewayReference;
  const result = await confirmGatewayPayment(payment, { reference, provider });
  res.json({ payment: result.payment, entry: result.entry, wallet: result.wallet });
});

// 23101106-Automated Invoicing: the student's finalized earnings ledger (GET /api/ledger/student).
// One row per released payment, newest first.
const getMyLedger = asyncHandler(async (req, res) => {
  const entries = await LedgerEntry.find({ studentId: req.user.userId })
    .populate("gigId", "title companyName")
    .sort({ releasedAt: -1 })
    .lean();
  res.json({ entries });
});

// 23101106-Automated Invoicing: the SME's B2B payment receipts (GET /api/ledger/employer).
// Same documents as above, seen from the buyer's side, with the student name added.
const getEmployerReceipts = asyncHandler(async (req, res) => {
  const entries = await LedgerEntry.find({ employerId: req.user.userId })
    .populate("gigId", "title companyName")
    .populate("studentId", "name")
    .sort({ releasedAt: -1 })
    .lean();
  res.json({ entries });
});

module.exports = {
  rejectLegacyPaymentRelease,
  createMonthlyPaymentObligations,
  getStudentPayments,
  getEmployerPayments,
  markPaymentSent,
  confirmPaymentReceived,
  finalizePayment,
  releasePayment,
  gatewayCallback,
  getMyLedger,
  getEmployerReceipts,
};
