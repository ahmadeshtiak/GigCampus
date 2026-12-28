// ============================================================
// Freemium business model: resolves what an account may actually use.
//
// A paid plan only counts while the stored subscription is active and the paid period has
// not ended, so an expired subscription silently falls back to the free tier instead of
// leaving premium features open forever.
//
// Two tiers share the stored plan value "pro": students get Student Pro, employers get
// SME Pro. The account role decides the tier, its features and its limits.
// ============================================================
const HttpError = require("./httpError");
const {
  FREE_LIMITS,
  featureLabel,
  proLimits,
  smeLimits,
  paidPlan,
  freePlan,
  tierName,
} = require("../constants/billing");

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

// Feature keys a paid account unlocks, per role.
const PAID_FEATURES = {
  student: [
    "manual_builder",
    "basic_pdf",
    "ai_summary",
    "grammar_rewrite",
    "ai_rewrite",
    "premium_templates",
    "github_unlimited",
    "github_auto_stats",
    "github_verified",
    "preapply_match",
  ],
  employer: ["basic_posts", "ats_keyword", "unlimited_posts", "ai_jd", "ats_semantic", "ats_summary", "ats_reevaluate"],
};

const FREE_FEATURES = {
  student: ["manual_builder", "basic_pdf", "github_basic"],
  employer: ["basic_posts", "ats_keyword"],
};

function planState(user, now = new Date()) {
  const stored = user?.subscription || {};
  const role = user?.role === "employer" ? "employer" : "student";
  const plan = stored.plan === "pro" ? "pro" : "free";
  const status = stored.status || (plan === "pro" ? "active" : "none");
  const periodEnd = asDate(stored.currentPeriodEnd);
  const expired = Boolean(periodEnd && periodEnd.getTime() <= now.getTime());
  const active = plan === "pro" && status === "active" && !expired;

  const tier = active ? paidPlan(role) : freePlan(role);

  const limits = active
    ? (role === "employer" ? smeLimits() : proLimits())
    : {
      aiSummariesPerDay: 0,
      grammarChecksPerDay: 0,
      jdEnhancementsPerDay: 0,
      atsEvaluationsPerDay: 0,
      githubRepos: FREE_LIMITS.githubRepos,
      activeGigPostsPerMonth: role === "employer" ? FREE_LIMITS.activeGigPostsPerMonth : 0,
    };

  return {
    role,
    // "pro" (paid) or "free" — the effective tier.
    plan: active ? "pro" : "free",
    // "Student Pro" / "SME Pro" / "Free" — for the UI.
    tierName: tier.name,
    tierId: tier.id,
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
    features: active ? PAID_FEATURES[role] : FREE_FEATURES[role],
    limits,
  };
}

const isPro = (user, now = new Date()) => planState(user, now).plan === "pro";

// True when the account's paid tier includes a specific feature key.
const hasFeature = (user, feature, now = new Date()) => planState(user, now).features.includes(feature);

// Throws 402 Payment Required: the client turns this into the upgrade card.
function assertFeature(user, feature, now = new Date()) {
  const state = planState(user, now);
  if (state.active) return state;

  throw new HttpError(
    402,
    `${featureLabel(feature)} is a ${tierName(state.role)} feature. Upgrade to unlock it.`,
    [{ field: "subscription", message: state.role === "employer" ? "sme_pro_required" : "student_pro_required", feature }]
  );
}

// Number of days a billing cycle covers (annual is 365, not 12 x 30).
const cycleDays = (billingCycle) => (billingCycle === "annual" ? 365 : 30);

// Activates the paid tier that matches the account role.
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
  hasFeature,
  assertFeature,
  activatePro,
  cancelPro,
  cycleDays,
};
