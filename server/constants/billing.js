// MODULE 1 / FEATURE 1 (freemium): plan catalogue for the Dynamic CV Builder.
// The free tier is the acquisition surface (manual builder + one basic PDF template).
// Student Pro is the paid tier (AI profile summary, LanguageTool grammar/tone rewrite,
// premium CV templates).

const PRO_FEATURES = {
  ai_summary: "AI profile summary generator",
  grammar_rewrite: "LanguageTool grammar & tone check",
  ai_rewrite: "AI rewrite for summaries and descriptions",
  premium_templates: "Premium CV templates",
};

const FREE_FEATURES = {
  manual_builder: "Manual CV form builder",
  basic_pdf: "Basic PDF export (1 template)",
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

const PLANS = {
  free: {
    id: "free",
    name: "Free",
    tagline: "Everything you need to get a first CV out the door.",
    currency: "BDT",
    monthlyPrice: 0,
    annualPrice: 0,
    features: [FREE_FEATURES.manual_builder, FREE_FEATURES.basic_pdf],
    limits: { aiSummariesPerDay: 0, grammarChecksPerDay: 0 },
  },
  pro: {
    id: "pro",
    name: "Student Pro",
    tagline: "Write a recruiter-ready CV in minutes.",
    currency: "BDT",
    monthlyPrice: 299,
    annualPrice: 2499,
    features: [...Object.values(FREE_FEATURES), ...Object.values(PRO_FEATURES)],
    premiumFeatures: Object.keys(PRO_FEATURES),
  },
};

const BILLING_CYCLES = ["monthly", "annual"];

const planCatalogue = () => {
  const limits = proLimits();
  return [PLANS.free, { ...PLANS.pro, limits }];
};

const featureLabel = (feature) => PRO_FEATURES[feature] || "This feature";

module.exports = {
  PLANS,
  PRO_FEATURES,
  BILLING_CYCLES,
  planCatalogue,
  proLimits,
  featureLabel,
};
