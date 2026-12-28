// ============================================================
// MODULE 3 / FEATURE 5: wallet bookkeeping.
//
// creditPaymentToWallet() is the last step of an automatic milestone release:
//   gross milestone amount - platform commission = net credited to the wallet.
// It is idempotent (one credit per payment), so a retried release or a gateway
// callback that arrives twice can never pay the student twice.
// ============================================================
const Wallet = require("../models/Wallet");
const WalletTransaction = require("../models/WalletTransaction");
const Withdrawal = require("../models/Withdrawal");
const HttpError = require("../utils/httpError");
const {
  COMMISSION_RATE,
  MIN_WITHDRAWAL_AMOUNT,
  WITHDRAWAL_METHODS,
  splitPayment,
} = require("../constants/payments");

// Finds the student's wallet, creating an empty one the first time it is needed.
const getOrCreateWallet = async (userId, currency = "BDT") => {
  try {
    return await Wallet.findOneAndUpdate(
      { userId },
      { $setOnInsert: { userId, currency } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;

    return Wallet.findOne({ userId });
  }
};

// Credits a paid milestone payment into the student's wallet, after commission.
const creditPaymentToWallet = async (payment) => {
  if (!payment) throw new HttpError(400, "A payment is required to credit the wallet.");

  const existing = await WalletTransaction.findOne({ paymentId: payment._id, type: "payment_credit" }).lean();
  if (existing) {
    const wallet = await getOrCreateWallet(payment.studentId, payment.currency);
    return { credited: false, alreadyCredited: true, wallet, transaction: existing };
  }

  // An explicit commission on the payment wins (it was fixed when the milestone was released);
  // otherwise the current platform rate applies.
  const breakdown = typeof payment.commissionAmount === "number" && typeof payment.netAmount === "number"
    ? {
      gross: Number(payment.amount),
      commission: Number(payment.commissionAmount),
      net: Number(payment.netAmount),
      rate: COMMISSION_RATE,
    }
    : splitPayment(payment.amount);

  const wallet = await Wallet.findOneAndUpdate(
    { userId: payment.studentId },
    {
      $inc: {
        availableBalance: breakdown.net,
        lifetimeCredited: breakdown.net,
        lifetimeCommission: breakdown.commission,
      },
      $set: { lastCreditedAt: new Date() },
      $setOnInsert: { userId: payment.studentId, currency: payment.currency || "BDT" },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  try {
    const transaction = await WalletTransaction.create({
      walletId: wallet._id,
      userId: payment.studentId,
      type: "payment_credit",
      amount: breakdown.net,
      grossAmount: breakdown.gross,
      commissionAmount: breakdown.commission,
      balanceAfter: wallet.availableBalance,
      paymentId: payment._id,
      milestoneId: payment.milestoneId || undefined,
      gigId: payment.gigId,
      reference: payment.paymentReference || "",
      currency: payment.currency || "BDT",
      description: `Milestone payment released (${breakdown.rate * 100}% platform commission)`,
    });

    return { credited: true, wallet, transaction, breakdown };
  } catch (error) {
    // Someone else credited this payment at the same moment: undo our increment.
    await Wallet.updateOne(
      { _id: wallet._id },
      {
        $inc: {
          availableBalance: -breakdown.net,
          lifetimeCredited: -breakdown.net,
          lifetimeCommission: -breakdown.commission,
        },
      }
    );

    if (error.code === 11000) {
      const transaction = await WalletTransaction.findOne({ paymentId: payment._id, type: "payment_credit" }).lean();
      return { credited: false, alreadyCredited: true, wallet: await getOrCreateWallet(payment.studentId), transaction };
    }

    throw error;
  }
};

// Reads the destination the payout should use: the request's own details, or the student's profile.
const resolvePayoutDestination = (user, body = {}) => {
  const saved = user?.profile?.payoutDetails || {};
  const method = String(body.method || saved.method || "").trim();
  const provider = String(body.provider || saved.provider || "").trim();
  const accountHolder = String(body.accountHolder || saved.accountHolder || "").trim();
  const accountNumber = String(body.accountNumber || saved.accountNumber || "").trim();
  const routingNumber = String(body.routingNumber || saved.routingNumber || "").trim();

  // Nothing supplied at all: the student still has to add payout details.
  if (!method && !provider && !accountHolder && !accountNumber) {
    throw new HttpError(400, "Add payout details (provider, account holder name and account number) before withdrawing.");
  }
  if (!WITHDRAWAL_METHODS.includes(method)) {
    throw new HttpError(400, "Choose bank or mobile wallet as the withdrawal destination.");
  }
  if (!provider || !accountHolder || !accountNumber) {
    throw new HttpError(400, "Add payout details (provider, account holder name and account number) before withdrawing.");
  }

  return { method, provider, accountHolder, accountNumber, routingNumber };
};

// Creates a withdrawal request and holds the money until it is paid out.
const requestWithdrawal = async (user, body = {}) => {
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new HttpError(400, "Enter a valid withdrawal amount.");
  }
  if (amount < MIN_WITHDRAWAL_AMOUNT) {
    throw new HttpError(400, `The minimum withdrawal is ${MIN_WITHDRAWAL_AMOUNT}.`);
  }

  const destination = resolvePayoutDestination(user, body);
  const wallet = await getOrCreateWallet(user._id);

  if (wallet.availableBalance < amount) {
    throw new HttpError(400, `You can withdraw up to ${wallet.availableBalance} ${wallet.currency}.`);
  }

  // Atomic hold: only succeeds while the balance still covers the amount.
  const held = await Wallet.findOneAndUpdate(
    { userId: user._id, availableBalance: { $gte: amount } },
    { $inc: { availableBalance: -amount, pendingBalance: amount } },
    { new: true }
  );
  if (!held) throw new HttpError(400, "Your wallet balance changed. Refresh and try again.");

  try {
    const withdrawal = await Withdrawal.create({
      userId: user._id,
      amount,
      currency: held.currency,
      ...destination,
      status: "Pending",
      requestedAt: new Date(),
    });

    const transaction = await WalletTransaction.create({
      walletId: held._id,
      userId: user._id,
      type: "withdrawal_hold",
      amount: -amount,
      balanceAfter: held.availableBalance,
      withdrawalId: withdrawal._id,
      currency: held.currency,
      description: `Withdrawal requested to ${destination.provider} ••••${destination.accountNumber.slice(-4)}`,
    });

    return { withdrawal, wallet: held, transaction };
  } catch (error) {
    await Wallet.updateOne(
      { userId: user._id },
      { $inc: { availableBalance: amount, pendingBalance: -amount } }
    );
    throw error;
  }
};

// Marks a request as paid out.
const completeWithdrawal = async (withdrawalId, { payoutReference = "", processedBy = null } = {}) => {
  const withdrawal = await Withdrawal.findById(withdrawalId);
  if (!withdrawal) throw new HttpError(404, "Withdrawal not found.");
  if (withdrawal.status === "Paid") return { withdrawal, wallet: await getOrCreateWallet(withdrawal.userId) };
  if (!["Pending", "Processing"].includes(withdrawal.status)) {
    throw new HttpError(409, "This withdrawal can no longer be completed.");
  }

  withdrawal.status = "Paid";
  withdrawal.payoutReference = String(payoutReference || "").trim().slice(0, 120);
  withdrawal.processedAt = new Date();
  if (processedBy) withdrawal.processedBy = processedBy;
  await withdrawal.save();

  const wallet = await Wallet.findOneAndUpdate(
    { userId: withdrawal.userId },
    {
      $inc: { pendingBalance: -withdrawal.amount, lifetimeWithdrawn: withdrawal.amount },
      $set: { lastWithdrawnAt: new Date() },
    },
    { new: true }
  );

  await WalletTransaction.create({
    walletId: wallet._id,
    userId: withdrawal.userId,
    type: "withdrawal_paid",
    amount: 0,
    balanceAfter: wallet.availableBalance,
    withdrawalId: withdrawal._id,
    reference: withdrawal.payoutReference,
    currency: withdrawal.currency,
    description: `Withdrawal paid out${withdrawal.payoutReference ? ` (${withdrawal.payoutReference})` : ""}`,
  });

  return { withdrawal, wallet };
};

// Rejects a request and returns the held money to the available balance.
const rejectWithdrawal = async (withdrawalId, { reason = "", processedBy = null } = {}) => {
  const withdrawal = await Withdrawal.findById(withdrawalId);
  if (!withdrawal) throw new HttpError(404, "Withdrawal not found.");
  if (withdrawal.status === "Rejected") return { withdrawal, wallet: await getOrCreateWallet(withdrawal.userId) };
  if (withdrawal.status === "Paid") throw new HttpError(409, "A paid withdrawal cannot be rejected.");

  withdrawal.status = "Rejected";
  withdrawal.note = String(reason || "").trim().slice(0, 300);
  withdrawal.processedAt = new Date();
  if (processedBy) withdrawal.processedBy = processedBy;
  await withdrawal.save();

  const wallet = await Wallet.findOneAndUpdate(
    { userId: withdrawal.userId },
    { $inc: { pendingBalance: -withdrawal.amount, availableBalance: withdrawal.amount } },
    { new: true }
  );

  await WalletTransaction.create({
    walletId: wallet._id,
    userId: withdrawal.userId,
    type: "withdrawal_released",
    amount: withdrawal.amount,
    balanceAfter: wallet.availableBalance,
    withdrawalId: withdrawal._id,
    currency: withdrawal.currency,
    description: `Withdrawal rejected${withdrawal.note ? `: ${withdrawal.note}` : ""} — funds returned`,
  });

  return { withdrawal, wallet };
};

// Paged wallet movement list.
const listTransactions = async (userId, { page = 1, limit = 20 } = {}) => {
  const safeLimit = Math.min(Math.max(Number.parseInt(limit, 10) || 20, 1), 50);
  const safePage = Math.max(Number.parseInt(page, 10) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [transactions, totalResults] = await Promise.all([
    WalletTransaction.find({ userId })
      .populate("gigId", "title")
      .populate("milestoneId", "title")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    WalletTransaction.countDocuments({ userId }),
  ]);

  return {
    transactions,
    totalResults,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(totalResults / safeLimit)),
  };
};

module.exports = {
  getOrCreateWallet,
  creditPaymentToWallet,
  requestWithdrawal,
  completeWithdrawal,
  rejectWithdrawal,
  listTransactions,
  resolvePayoutDestination,
};
