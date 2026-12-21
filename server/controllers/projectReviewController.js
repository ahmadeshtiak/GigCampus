// MODULE 3 / FEATURE 6: HTTP layer for the two-way reviews and the Trust Score dashboard.
const asyncHandler = require("../utils/asyncHandler");
const {
  eligibilityFor,
  createProjectReview,
  reviewDashboardFor,
} = require("../services/projectReviewService");

// GET /api/project-reviews/me - my Trust Score, the reviews I received/wrote and the projects
// that are waiting for my review.
const getMyReviews = asyncHandler(async (req, res) => {
  const dashboard = await reviewDashboardFor(req.user);
  res.json(dashboard);
});

// GET /api/project-reviews/eligibility/:applicationId - what the review form needs to know.
const getEligibility = asyncHandler(async (req, res) => {
  res.json(await eligibilityFor(req.user, req.params.applicationId));
});

// POST /api/reviews - write the one review this party may leave for this project.
const createReview = asyncHandler(async (req, res) => {
  const result = await createProjectReview(req.user, {
    applicationId: req.body?.applicationId,
    score: req.body?.score,
    comment: req.body?.comment,
    categories: req.body?.categories,
    wouldWorkAgain: req.body?.wouldWorkAgain,
  });
  res.status(201).json({
    message: "Review published. It now counts towards both Trust Scores.",
    ...result,
  });
});

// GET /api/project-reviews/project/:applicationId - both sides of one project.
const getProjectReviews = asyncHandler(async (req, res) => {
  const eligibility = await eligibilityFor(req.user, req.params.applicationId);
  res.json(eligibility);
});

module.exports = { getMyReviews, getEligibility, createReview, getProjectReviews };
