const Gig = require("../models/Gig");
const Payment = require("../models/Payment");
const HttpError = require("../utils/httpError");

async function ensureMilestonePayment(milestone) {
  if (!Number.isFinite(Number(milestone.paymentAmount)) || milestone.paymentAmount <= 0) return null;
  const gig = await Gig.findById(milestone.gigId).select("currency");
  if (!gig) throw new HttpError(404, "Gig not found for this assignment.");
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
          amount: milestone.paymentAmount,
          currency: gig.currency || "BDT",
          status: "Pending",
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
