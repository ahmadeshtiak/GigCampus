const Gig = require("../models/Gig");
const Payment = require("../models/Payment");
const HttpError = require("../utils/httpError");
const { splitPayment } = require("../constants/payments");

// Creates (or returns) the payment obligation for an approved milestone.
// `amount` lets the caller pass the amount agreed in the finalized contract schedule;
// without it the employer's milestone amount is used.
async function ensureMilestonePayment(milestone, { amount, amountSource = "milestone", contractId } = {}) {
  const payableAmount = Number.isFinite(Number(amount)) && Number(amount) > 0
    ? Number(amount)
    : Number(milestone.paymentAmount);

  if (!Number.isFinite(payableAmount) || payableAmount <= 0) return null;

  const gig = await Gig.findById(milestone.gigId).select("currency");
  if (!gig) throw new HttpError(404, "Gig not found for this assignment.");

  const breakdown = splitPayment(payableAmount);

  try {
    return await Payment.findOneAndUpdate(
      { type: "milestone", milestoneId: milestone._id },
      {
        $setOnInsert: {
          type: "milestone",
          milestoneId: milestone._id,
          applicationId: milestone.applicationId,
          gigId: milestone.gigId,
          studentId: milestone.studentId,
          employerId: milestone.employerId,
          amount: payableAmount,
          currency: gig.currency || "BDT",
          status: "Pending",
          amountSource,
          contractId: contractId || undefined,
          commissionRate: breakdown.rate,
          commissionAmount: breakdown.commission,
          netAmount: breakdown.net,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await Payment.findOne({ type: "milestone", milestoneId: milestone._id });
    if (!existing) throw error;
    return existing;
  }
}

module.exports = { ensureMilestonePayment };
