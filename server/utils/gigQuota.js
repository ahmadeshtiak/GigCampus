// ============================================================
// Freemium / M1.3: how many gigs a free employer may publish per month.
// "Active gigs" are gigs that were published this calendar month; drafts never count,
// and Pro accounts are not limited at all.
// ============================================================
const Gig = require("../models/Gig");
const { FREE_LIMITS } = require("../constants/billing");

// Start of the current month in UTC, matching how the gigs are timestamped.
const startOfMonth = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

// Gigs this employer published in the current month.
const countPublishedThisMonth = (employerId, now = new Date()) => Gig.countDocuments({
  employerId,
  publishedAt: { $gte: startOfMonth(now) },
});

// Whether another publication is allowed, and what to tell the client.
const gigQuotaState = async (employer, subscription, now = new Date()) => {
  if (!subscription?.active) {
    const used = await countPublishedThisMonth(employer.userId, now);
    const limit = FREE_LIMITS.activeGigPostsPerMonth;

    return {
      plan: "free",
      unlimited: false,
      limit,
      used,
      remaining: Math.max(0, limit - used),
      canPost: used < limit,
      upgradeTier: "SME Pro",
    };
  }

  return {
    plan: "pro",
    unlimited: true,
    limit: null,
    used: await countPublishedThisMonth(employer.userId, now),
    remaining: null,
    canPost: true,
    upgradeTier: "SME Pro",
  };
};

// Error used when the free monthly allowance is used up.
const quotaError = (state) => ({
  status: 402,
  message: `The free plan allows ${state.limit} published gigs per month. Upgrade to SME Pro for unlimited postings.`,
  fields: [{ field: "subscription", message: "sme_pro_required", feature: "unlimited_posts" }],
});

module.exports = { startOfMonth, countPublishedThisMonth, gigQuotaState, quotaError };
