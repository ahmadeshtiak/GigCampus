// ============================================================
// MODULE 3 / FEATURE 5: automatic milestone payment release.
//
// approve milestone -> gateway checkout -> verified payment -> platform commission
// deducted -> net amount credited to the student's wallet -> receipt in the ledger.
//
// completePayment() is the single place where a payment becomes "Paid", so the
// automatic path and the older manual path (sent -> confirmed -> finalized) both
// produce exactly one receipt and exactly one wallet credit.
// ============================================================
const crypto = require("node:crypto");

const Gig = require("../models/Gig");
const LedgerEntry = require("../models/LedgerEntry");
const Milestone = require("../models/Milestone");
const User = require("../models/User");
const HttpError = require("../utils/httpError");
const { splitPayment } = require("../constants/payments");
const { createCheckout, verifyPayment, activeProvider, isConfigured } = require("./paymentGateway");
const { creditPaymentToWallet } = require("./walletService");

const receiptNumber = () => `GC-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;

// Creates the ledger receipt for a payment, unless it already exists.
const ensureReceiptForPayment = async (payment) => {
  const existing = await LedgerEntry.findOne({ paymentId: payment._id });
  if (existing) return existing;

  const [gig, employer, student] = await Promise.all([
    Gig.findById(payment.gigId).select("title currency"),
    User.findById(payment.employerId).select("name profile"),
    User.findById(payment.studentId).select("name profile"),
  ]);
  if (!gig || !employer || !student) {
    throw new HttpError(404, "Payment parties or gig could not be found.");
  }

  const workLabel = payment.type === "milestone" && payment.milestoneId
    ? (await Milestone.findById(payment.milestoneId).select("title"))?.title
    : `${new Date(payment.periodStart).toLocaleDateString()} – ${new Date(payment.periodEnd).toLocaleDateString()}`;
  if (!workLabel) throw new HttpError(404, "The assignment linked to this payment could not be found.");

  try {
    return await LedgerEntry.create({
      receiptNumber: receiptNumber(),
      paymentId: payment._id,
      milestoneId: payment.milestoneId || undefined,
      applicationId: payment.applicationId,
      gigId: payment.gigId,
      employerId: employer._id,
      studentId: student._id,
      amount: payment.amount,
      currency: payment.currency || gig.currency || "BDT",
      paymentReference: payment.paymentReference || payment.gatewayReference || "-",
      description: `${gig.title} — ${workLabel}`.slice(0, 240),
      releasedAt: new Date(),
      receiptSnapshot: {
        sellerName: student.name,
        sellerAddress: student.profile?.location || "",
        sellerTaxId: student.profile?.taxId || "",
        buyerName: employer.profile?.companyName || employer.name,
        buyerAddress: employer.profile?.businessAddress || "",
        buyerTaxId: employer.profile?.taxId || "",
        studentName: student.name,
      },
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const entry = await LedgerEntry.findOne({ paymentId: payment._id });
    if (!entry) throw new HttpError(409, "This payment reference is already recorded.");
    return entry;
  }
};

// Final step of any release: mark paid, deduct commission, write the receipt, credit the wallet.
const completePayment = async (payment, { reference, provider } = {}) => {
  const breakdown = typeof payment.commissionAmount === "number" && typeof payment.netAmount === "number"
    ? {
      gross: Number(payment.amount),
      commission: Number(payment.commissionAmount),
      net: Number(payment.netAmount),
      rate: payment.commissionRate ?? splitPayment(payment.amount).rate,
    }
    : splitPayment(payment.amount);

  if (payment.status !== "Paid") {
    payment.status = "Paid";
    payment.paidAt = new Date();
    payment.paymentReference = reference || payment.paymentReference || payment.gatewayReference || "";
    payment.commissionRate = breakdown.rate;
    payment.commissionAmount = breakdown.commission;
    payment.netAmount = breakdown.net;
    payment.gatewayStatus = "succeeded";
    payment.gatewayReleasedAt = new Date();
    if (provider) payment.gatewayProvider = provider;
    await payment.save();
  }

  const entry = await ensureReceiptForPayment(payment);
  const credit = await creditPaymentToWallet(payment);

  return {
    payment,
    entry,
    wallet: credit.wallet,
    walletTransaction: credit.transaction,
    credited: credit.credited,
    breakdown,
  };
};

// Starts an automatic release through the active gateway.
// The mock gateway approves immediately; real gateways return a checkout URL and leave
// the payment in "Processing" until their callback confirms it.
const releasePaymentAutomatically = async (payment, { provider } = {}) => {
  if (!payment) return null;
  if (payment.status === "Paid") {
    return { payment, alreadyPaid: true };
  }
  if (!["Pending", "Processing", "Failed"].includes(payment.status)) {
    throw new HttpError(409, `A payment that is already "${payment.status}" cannot be released automatically.`);
  }

  const chosenProvider = provider || (isConfigured(activeProvider()) ? activeProvider() : "mock");

  let checkout;
  try {
    checkout = await createCheckout({ payment, provider: chosenProvider });
  } catch (error) {
    payment.status = "Failed";
    payment.gatewayStatus = "failed";
    payment.gatewayProvider = chosenProvider;
    await payment.save();
    throw error;
  }

  payment.gatewayProvider = checkout.provider;
  payment.gatewayReference = checkout.reference;
  payment.checkoutUrl = checkout.checkoutUrl || "";
  payment.gatewayStatus = checkout.status === "succeeded" ? "succeeded" : "pending";

  if (checkout.status === "succeeded" || checkout.autoConfirm) {
    return completePayment(payment, { reference: checkout.reference, provider: checkout.provider });
  }

  payment.status = "Processing";
  await payment.save();

  return {
    payment,
    requiresConfirmation: true,
    checkoutUrl: checkout.checkoutUrl,
    provider: checkout.provider,
  };
};

// Gateway callback / webhook: verify with the provider, then finish the release.
const confirmGatewayPayment = async (payment, { reference, provider } = {}) => {
  if (!payment) throw new HttpError(404, "Payment not found.");
  if (payment.status === "Paid") return { payment, alreadyPaid: true };

  const providerName = provider || payment.gatewayProvider || activeProvider();
  const gatewayReference = reference || payment.gatewayReference;
  if (!gatewayReference) throw new HttpError(400, "This payment has no gateway reference to confirm.");

  const verification = await verifyPayment(gatewayReference, providerName);
  if (verification.status !== "succeeded") {
    payment.gatewayStatus = verification.status === "failed" ? "failed" : "pending";
    if (verification.status === "failed") payment.status = "Failed";
    await payment.save();
    throw new HttpError(409, "The payment gateway has not confirmed this payment yet.");
  }

  return completePayment(payment, { reference: verification.reference || gatewayReference, provider: providerName });
};

module.exports = {
  ensureReceiptForPayment,
  completePayment,
  releasePaymentAutomatically,
  confirmGatewayPayment,
};
