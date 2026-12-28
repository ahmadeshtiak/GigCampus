// ============================================================
// Freemium business model: plan catalogue for both sides of the marketplace.
//
//   Student Pro  (role: student)  — CV tools, GitHub portfolio, pre-apply match check
//   SME Pro      (role: employer) — unlimited gig posts, AI JD Enhancer, full ATS scoring
//
// The stored value on User.subscription.plan is "pro" for either tier; the account's role
// decides which tier that is. That keeps one subscription field for both sides of the market.
// ============================================================

// ---- Student Pro features (M1.1 + M1.2 + M2.2 student side) ----
const STUDENT_PRO_FEATURES = {
  ai_summary: "AI profile summary generator",
  grammar_rewrite: "LanguageTool grammar & tone check",
  ai_rewrite: "AI rewrite for summaries and descriptions",
  premium_templates: "Premium CV templates",
  github_unlimited: "Unlimited GitHub repository sync",
  github_auto_stats: "Auto-updating commit stats",
  github_verified: "Verified Coder profile badge",
  preapply_match: "Pre-Apply Match Check (missing skills before you apply)",
};

const STUDENT_FREE_FEATURES = {
  manual_builder: "Manual CV form builder",
  basic_pdf: "Basic PDF export (1 template)",
  github_basic: "GitHub sync for up to 2 repositories (manual refresh)",
};

// ---- SME Pro features (M1.3 + M2.2 employer side) ----
const SME_PRO_FEATURES = {
  unlimited_posts: "Unlimited active gig postings",
  ai_jd: "AI JD Enhancer (rough notes → structured deliverables & budget)",
  ats_semantic: "Full LLM semantic ATS Match Score (%)",
  ats_summary: "2-sentence candidate match summary",
  ats_reevaluate: "1-click re-evaluation of any applicant",
};

const SME_FREE_FEATURES = {
  basic_posts: "Plain-text gig posting (2 active gigs per month)",
  ats_keyword: "Keyword tag overlap count on applicants",
};

// ---- Free-tier hard limits ----
const FREE_LIMITS = {
  // M1.2: free accounts sync at most this many public repositories.
  githubRepos: 2,
  // M1.3: free employers may have this many gigs published per calendar month.
  activeGigPostsPerMonth: 2,
};

// Quotas that keep the paid external APIs (AI + LanguageTool) from being abused.
const dailyLimit = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const proLimits = () => ({
  aiSummariesPerDay: dailyLimit(process.env.AI_SUMMARY_DAILY_LIMIT, 20),
  grammarChecksPerDay: dailyLimit(process.env.GRAMMAR_DAILY_LIMIT, 100),
});

const smeLimits = () => ({
  // AI JD enhancements per day, to protect the AI provider key.
  jdEnhancementsPerDay: dailyLimit(process.env.AI_JD_DAILY_LIMIT, 30),
  atsEvaluationsPerDay: dailyLimit(process.env.ATS_AI_DAILY_LIMIT, 100),
});

const PLANS = {
  free: {
    id: "free",
    name: "Free",
    role: "student",
    tagline: "Everything you need to get a first CV out the door.",
    currency: "BDT",
    monthlyPrice: 0,
    annualPrice: 0,
    features: Object.values(STUDENT_FREE_FEATURES),
    limits: { aiSummariesPerDay: 0, grammarChecksPerDay: 0, githubRepos: FREE_LIMITS.githubRepos },
  },
  // Student Pro — stored as plan "pro" on a student account.
  pro: {
    id: "pro",
    name: "Student Pro",
    role: "student",
    tagline: "Write a recruiter-ready CV in minutes.",
    currency: "BDT",
    monthlyPrice: 299,
    annualPrice: 2499,
    features: [...Object.values(STUDENT_FREE_FEATURES), ...Object.values(STUDENT_PRO_FEATURES)],
    premiumFeatures: Object.keys(STUDENT_PRO_FEATURES),
  },
  // SME Pro — stored as plan "pro" on an employer account.
  sme_free: {
    id: "sme_free",
    name: "Free",
    role: "employer",
    tagline: "Post your first gigs and read applicant skill overlap.",
    currency: "BDT",
    monthlyPrice: 0,
    annualPrice: 0,
    features: Object.values(SME_FREE_FEATURES),
    limits: { activeGigPostsPerMonth: FREE_LIMITS.activeGigPostsPerMonth },
  },
  sme_pro: {
    id: "sme_pro",
    name: "SME Pro",
    role: "employer",
    tagline: "Hire faster with AI job posts and real candidate matching.",
    currency: "BDT",
    monthlyPrice: 499,
    annualPrice: 4499,
    features: [...Object.values(SME_FREE_FEATURES), ...Object.values(SME_PRO_FEATURES)],
    premiumFeatures: Object.keys(SME_PRO_FEATURES),
  },
};

const BILLING_CYCLES = ["monthly", "annual"];

// Which catalogue entry a role's paid tier maps to.
const paidTierKey = (role) => (role === "employer" ? "sme_pro" : "pro");
const freeTierKey = (role) => (role === "employer" ? "sme_free" : "free");

const paidPlan = (role) => PLANS[paidTierKey(role)];
const freePlan = (role) => PLANS[freeTierKey(role)];

// Plan catalogue for one role: [free, paid].
const planCatalogue = (role = "student") => {
  const paid = paidPlan(role);
  const limits = role === "employer" ? smeLimits() : proLimits();

  return [freePlan(role), { ...paid, limits }];
};

// Both pricing tables (used by the public pricing endpoint).
const allPlans = () => [...planCatalogue("student"), ...planCatalogue("employer")];

// Feature labels for either tier, so error messages name the right thing.
const FEATURE_LABELS = { ...STUDENT_PRO_FEATURES, ...SME_PRO_FEATURES };
const featureLabel = (feature) => FEATURE_LABELS[feature] || "This feature";

const tierName = (role) => paidPlan(role).name;

module.exports = {
  PLANS,
  PRO_FEATURES: STUDENT_PRO_FEATURES,
  STUDENT_PRO_FEATURES,
  SME_PRO_FEATURES,
  STUDENT_FREE_FEATURES,
  SME_FREE_FEATURES,
  FREE_LIMITS,
  BILLING_CYCLES,
  planCatalogue,
  allPlans,
  proLimits,
  smeLimits,
  paidPlan,
  freePlan,
  paidTierKey,
  freeTierKey,
  featureLabel,
  tierName,
};
