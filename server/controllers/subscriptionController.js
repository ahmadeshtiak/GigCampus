// MODULE 1 / FEATURE 1 (freemium): subscription endpoints for the Student Pro tier.
//
// Billing note: GigCampus does not process or hold funds elsewhere in this project either, so the
// upgrade endpoint runs a clearly-labelled simulated checkout (source: "simulated_checkout").
// A real gateway (SSLCommerz / Stripe / bKash) only has to replace `simulateCheckout` with a
// create-session call plus a webhook that sets the same subscription fields.
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const { BILLING_CYCLES, PLANS, PRO_FEATURES, planCatalogue } = require("../constants/billing");
const { planState, activatePro, cancelPro } = require("../utils/subscription");

const HISTORY_LIMIT = 20;

const pushHistory = (user, entry) => {
  const history = Array.isArray(user.subscription?.history) ? user.subscription.history : [];
  user.subscription.history = [...history, { at: new Date(), ...entry }].slice(-HISTORY_LIMIT);
};

// Stand-in for a payment gateway. Returns a reference the account history can quote.
async function simulateCheckout({ userId, billingCycle, paymentReference }) {
  return {
    ok: true,
    reference: paymentReference || `SIM-${billingCycle.toUpperCase()}-${String(userId).slice(-6)}-${Date.now()}`,
  };
}

const subscriptionPayload = (user) => ({
  subscription: planState(user),
  plans: planCatalogue(),
  premiumFeatures: PRO_FEATURES,
});

// GET /api/subscription - the caller's plan, limits and the full plan catalogue.
const getSubscription = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.userId).select("subscription");
  if (!user) throw new HttpError(404, "This account could not be found.");
  res.json(subscriptionPayload(user));
});

// GET /api/subscription/plans - public pricing table for the landing page / upsell cards.
const getPlans = (_req, res) => {
  res.json({ plans: planCatalogue(), premiumFeatures: PRO_FEATURES });
};

// POST /api/subscription/upgrade - activate Student Pro for a billing cycle.
const upgrade = asyncHandler(async (req, res) => {
  const billingCycle = String(req.body?.billingCycle || "monthly").toLowerCase();
  if (!BILLING_CYCLES.includes(billingCycle)) {
    throw new HttpError(422, "Choose a monthly or annual plan.", [{ field: "billingCycle", message: "Choose monthly or annual." }]);
  }
  if (String(req.body?.paymentReference || "").length > 120) {
    throw new HttpError(422, "The payment reference is too long.", [{ field: "paymentReference", message: "120 characters maximum." }]);
  }

  const user = await User.findById(req.user.userId).select("subscription");
  if (!user) throw new HttpError(404, "This account could not be found.");

  const current = planState(user);
  if (current.active && current.billingCycle === billingCycle) {
    return res.json({
      message: `Student Pro is already active${current.currentPeriodEnd ? ` until ${current.currentPeriodEnd.toISOString().slice(0, 10)}` : ""}.`,
      alreadyActive: true,
      ...subscriptionPayload(user),
    });
  }

  const checkout = await simulateCheckout({ userId: req.user.userId, billingCycle, paymentReference: req.body?.paymentReference });
  if (!checkout.ok) throw new HttpError(402, "The payment could not be completed.");

  const previousPlan = current.purchasedPlan;
  user.subscription = {
    ...(user.subscription?.toObject ? user.subscription.toObject() : user.subscription || {}),
    ...activatePro(user, { billingCycle }),
    lastPaymentReference: checkout.reference,
    history: user.subscription?.history || [],
  };
  pushHistory(user, {
    action: "upgrade",
    plan: "pro",
    billingCycle,
    note: `Simulated checkout ${checkout.reference}`,
  });
  await user.save();

  res.json({
    message: `Student Pro is now active (${billingCycle} plan, ৳${billingCycle === "annual" ? PLANS.pro.annualPrice : PLANS.pro.monthlyPrice}).`,
    upgradedFrom: previousPlan,
    simulated: true,
    ...subscriptionPayload(user),
  });
});

// POST /api/subscription/cancel - drop back to the free tier immediately.
const cancel = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.userId).select("subscription");
  if (!user) throw new HttpError(404, "This account could not be found.");

  if (!planState(user).active) {
    throw new HttpError(409, "There is no active Student Pro subscription to cancel.");
  }

  user.subscription = {
    ...(user.subscription?.toObject ? user.subscription.toObject() : user.subscription || {}),
    ...cancelPro(),
    history: user.subscription?.history || [],
  };
  pushHistory(user, { action: "cancel", plan: "free", note: "Cancelled by the student" });
  await user.save();

  res.json({
    message: "Student Pro cancelled. Your account is back on the free plan.",
    ...subscriptionPayload(user),
  });
});

module.exports = { getSubscription, getPlans, upgrade, cancel, simulateCheckout };
