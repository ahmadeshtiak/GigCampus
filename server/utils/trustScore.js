// MODULE 3 / FEATURE 6: Trust Score maths (pure helpers, no database access).
//
// The public Trust Score answers "how trustworthy is this person/company, based on finished
// projects?" - so it is built only from reviews left after a project concluded.
//
// A raw average is unfair to newcomers (one 5-star review would read as a perfect 100 and one
// bad day would destroy the score), so the score is smoothed with a Bayesian prior:
//
//   trustScore = 100 * (SUM(scores) + PRIOR_SCORE * PRIOR_WEIGHT) / (reviewCount + PRIOR_WEIGHT)
//
// With the defaults below the first 5-star review yields 82, four 5-star reviews yield 90, and a
// single 1-star review yields 62 - useful signal, never an extreme.

const PRIOR_SCORE = 3.8;
const PRIOR_WEIGHT = 3;
const MIN_SCORE = 1;
const MAX_SCORE = 5;
const CATEGORY_KEYS = ["communication", "quality", "timeliness", "professionalism"];

const round2 = (value) => Math.round(value * 100) / 100;

const isScore = (value) => Number.isInteger(value) && value >= MIN_SCORE && value <= MAX_SCORE;

// "A project has concluded" = at least one payment exists and every payment is Paid
// (work delivered -> milestone approved -> transfer confirmed -> released to the ledger).
function isProjectConcluded(payments = []) {
  const rows = Array.isArray(payments) ? payments : [];
  if (!rows.length) {
    return {
      concluded: false,
      reason: "This project has no recorded payment yet, so it is not finished.",
      completedAt: null,
    };
  }
  const outstanding = rows.filter((payment) => payment.status !== "Paid");
  if (outstanding.length) {
    return {
      concluded: false,
      reason: `The project is still open: ${outstanding.length} of ${rows.length} payment(s) are not released yet.`,
      completedAt: null,
    };
  }
  const dates = rows.map((payment) => payment.paidAt || payment.updatedAt).filter(Boolean)
    .map((value) => new Date(value))
    .filter((date) => !Number.isNaN(date.getTime()));
  const completedAt = dates.length ? new Date(Math.max(...dates.map((date) => date.getTime()))) : null;
  return { concluded: true, reason: "", completedAt };
}

function trustLabel(trustScore, reviewCount) {
  if (!reviewCount) return "New";
  if (trustScore >= 85) return "Excellent";
  if (trustScore >= 70) return "Good";
  if (trustScore >= 50) return "Fair";
  return "Needs attention";
}

// reviews: documents (or plain objects) with score, wouldWorkAgain and categories.
function summarizeReviews(reviews = []) {
  const rows = (Array.isArray(reviews) ? reviews : []).filter((review) => isScore(review?.score));
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;

  for (const review of rows) {
    distribution[review.score] += 1;
    total += review.score;
  }

  const reviewCount = rows.length;
  const averageScore = reviewCount ? round2(total / reviewCount) : 0;
  // Smoothed average (1-5) rescaled to a 0-100 "trust" percentage.
  const trustScore = reviewCount
    ? Math.round((((total + PRIOR_SCORE * PRIOR_WEIGHT) / (reviewCount + PRIOR_WEIGHT)) / MAX_SCORE) * 100)
    : 0;

  const recommender = rows.filter((review) => review.wouldWorkAgain === true).length;
  const recommenderPool = rows.filter((review) => typeof review.wouldWorkAgain === "boolean").length;

  const categoryAverages = {};
  for (const key of CATEGORY_KEYS) {
    const values = rows.map((review) => review.categories?.[key]).filter(isScore);
    categoryAverages[key] = values.length ? round2(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
  }

  return {
    reviewCount,
    averageScore,
    trustScore,
    label: trustLabel(trustScore, reviewCount),
    distribution,
    positiveShare: reviewCount ? Math.round((distribution[4] + distribution[5]) / reviewCount * 100) : 0,
    wouldWorkAgainRate: recommenderPool ? Math.round((recommender / recommenderPool) * 100) : null,
    categoryAverages,
  };
}

// Review cards shown publicly: newest first, author identity kept to a display name.
function toPublicReviews(reviews = [], limit = 10) {
  return (Array.isArray(reviews) ? reviews : [])
    .filter((review) => review?.status === "published" || review?.status === undefined)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, limit)
    .map((review) => ({
      id: String(review._id || ""),
      score: review.score,
      comment: review.comment || "",
      direction: review.direction,
      wouldWorkAgain: review.wouldWorkAgain ?? null,
      createdAt: review.createdAt || null,
      author: {
        displayName: review.authorSnapshot?.displayName || "GigCampus member",
        subtitle: review.authorSnapshot?.subtitle || "",
      },
      project: {
        title: review.projectSnapshot?.title || "",
        completedAt: review.projectSnapshot?.completedAt || null,
      },
    }));
}

module.exports = {
  PRIOR_SCORE,
  PRIOR_WEIGHT,
  CATEGORY_KEYS,
  isScore,
  isProjectConcluded,
  summarizeReviews,
  trustLabel,
  toPublicReviews,
  round2,
};
