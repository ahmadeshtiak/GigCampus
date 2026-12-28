// ============================================================
// MODULE 3 / FEATURE 5: the student's wallet.
// Balance, the commission breakdown, movement history, and withdrawal requests.
// ============================================================
const Withdrawal = require("../models/Withdrawal");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const {
  COMMISSION_RATE,
  MIN_WITHDRAWAL_AMOUNT,
  WITHDRAWAL_METHODS,
  WITHDRAWAL_STATUSES,
} = require("../constants/payments");
const { activeProvider, isConfigured } = require("../services/paymentGateway");
const {
  getOrCreateWallet,
  requestWithdrawal,
  listTransactions,
} = require("../services/walletService");

// GET /api/wallet — balance, lifetime totals and the rules the UI has to show.
const getWallet = asyncHandler(async (req, res) => {
  const [wallet, user] = await Promise.all([
    getOrCreateWallet(req.user.userId),
    User.findById(req.user.userId).select("profile.payoutDetails"),
  ]);

  const payout = user?.profile?.payoutDetails || {};
  const hasPayoutDetails = Boolean(
    WITHDRAWAL_METHODS.includes(payout.method) && payout.provider && payout.accountHolder && payout.accountNumber
  );

  res.json({
    wallet: {
      currency: wallet.currency,
      availableBalance: wallet.availableBalance,
      pendingBalance: wallet.pendingBalance,
      totalBalance: wallet.availableBalance + wallet.pendingBalance,
      lifetimeCredited: wallet.lifetimeCredited,
      lifetimeCommission: wallet.lifetimeCommission,
      lifetimeWithdrawn: wallet.lifetimeWithdrawn,
      lastCreditedAt: wallet.lastCreditedAt,
      lastWithdrawnAt: wallet.lastWithdrawnAt,
    },
    rules: {
      commissionRate: COMMISSION_RATE,
      minimumWithdrawal: MIN_WITHDRAWAL_AMOUNT,
      withdrawalMethods: WITHDRAWAL_METHODS,
    },
    payout: {
      hasPayoutDetails,
      method: payout.method || "",
      provider: payout.provider || "",
      accountHolder: payout.accountHolder || "",
      accountNumberLast4: payout.accountNumber ? String(payout.accountNumber).slice(-4) : "",
    },
    gateway: {
      provider: activeProvider(),
      simulated: !isConfigured("sslcommerz") && !isConfigured("stripe") && !isConfigured("bkash"),
    },
  });
});

// GET /api/wallet/transactions?page&limit
const getWalletTransactions = asyncHandler(async (req, res) => {
  const result = await listTransactions(req.user.userId, {
    page: req.query.page,
    limit: req.query.limit,
  });

  res.json(result);
});

// GET /api/wallet/withdrawals
const getWithdrawals = asyncHandler(async (req, res) => {
  const withdrawals = await Withdrawal.find({ userId: req.user.userId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.json({ withdrawals, statuses: WITHDRAWAL_STATUSES });
});

// POST /api/wallet/withdrawals
const createWithdrawal = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.userId).select("profile.payoutDetails name email");
  if (!user) throw new HttpError(404, "Account not found.");

  const { withdrawal, wallet } = await requestWithdrawal(user, req.body);

  res.status(201).json({
    withdrawal,
    wallet: {
      currency: wallet.currency,
      availableBalance: wallet.availableBalance,
      pendingBalance: wallet.pendingBalance,
    },
  });
});

module.exports = {
  getWallet,
  getWalletTransactions,
  getWithdrawals,
  createWithdrawal,
};
