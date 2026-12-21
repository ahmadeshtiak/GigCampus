// MODULE 1 / FEATURE 1 (freemium): resolves what an account may actually use.
// A "pro" plan only counts while the stored subscription is active and the paid period
// has not ended, so an expired subscription silently falls back to the free tier instead
// of leaving premium features open forever.
const HttpError = require("./httpError");
const { featureLabel, proLimits } = require("../constants/billing");

const asDate = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

// Shape stored on User.subscription. Missing/partial data is treated as the free tier.
const emptySubscription = () => ({
  plan: "free",
  status: "none",
  billingCycle: "monthly",
  startedAt: null,
  currentPeriodEnd: null,
  cancelledAt: null,
});

function planState(user, now = new Date()) {
  const stored = user?.subscription || {};
  const plan = stored.plan === "pro" ? "pro" : "free";
  const status = stored.status || (plan === "pro" ? "active" : "none");
  const periodEnd = asDate(stored.currentPeriodEnd);
  const expired = Boolean(periodEnd && periodEnd.getTime() <= now.getTime());
  const active = plan === "pro" && status === "active" && !expired;

  const limits = active
    ? proLimits()
    : { aiSummariesPerDay: 0, grammarChecksPerDay: 0 };

  return {
    plan: active ? "pro" : "free",
    purchasedPlan: plan,
    status: expired && plan === "pro" ? "expired" : status,
    active,
    billingCycle: stored.billingCycle || "monthly",
    startedAt: asDate(stored.startedAt),
    currentPeriodEnd: periodEnd,
    cancelledAt: asDate(stored.cancelledAt),
    daysLeft: active && periodEnd
      ? Math.max(0, Math.ceil((periodEnd.getTime() - now.getTime()) / 86400000))
      : 0,
    features: active
      ? ["manual_builder", "basic_pdf", "ai_summary", "grammar_rewrite", "ai_rewrite", "premium_templates"]
      : ["manual_builder", "basic_pdf"],
    limits,
  };
}

const isPro = (user, now = new Date()) => planState(user, now).plan === "pro";

// Throws 402 Payment Required: the client turns this into the Student Pro upsell card.
function assertFeature(user, feature, now = new Date()) {
  if (isPro(user, now)) return planState(user, now);
  throw new HttpError(
    402,
    `${featureLabel(feature)} is a Student Pro feature. Upgrade to unlock it.`,
    [{ field: "subscription", message: "student_pro_required", feature }]
  );
}

// Number of days a billing cycle covers (annual is 365, not 12 x 30).
const cycleDays = (billingCycle) => (billingCycle === "annual" ? 365 : 30);

function activatePro(user, { billingCycle = "monthly", now = new Date() } = {}) {
  const cycle = billingCycle === "annual" ? "annual" : "monthly";
  const periodEnd = new Date(now.getTime() + cycleDays(cycle) * 86400000);
  return {
    plan: "pro",
    status: "active",
    billingCycle: cycle,
    startedAt: now,
    currentPeriodEnd: periodEnd,
    cancelledAt: null,
  };
}

function cancelPro(now = new Date()) {
  return {
    ...emptySubscription(),
    status: "cancelled",
    cancelledAt: now,
  };
}

module.exports = {
  emptySubscription,
  planState,
  isPro,
  assertFeature,
  activatePro,
  cancelPro,
  cycleDays,
};
