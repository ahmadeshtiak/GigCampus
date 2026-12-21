// MODULE 3 / FEATURE 6: two-way review routes.
const express = require("express");
const rateLimit = require("express-rate-limit");

const authMiddleware = require("../middleware/authMiddleware");
const { errorHandler } = require("../middleware/errorHandler");
const {
  getMyReviews,
  getEligibility,
  createReview,
  getProjectReviews,
} = require("../controllers/projectReviewController");

const router = express.Router();
router.use(authMiddleware);

// A review is written once per project, so a small limit is enough to stop double submits.
const submitLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 12,
  keyGenerator: (req) => req.user?.userId || "anonymous",
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many review submissions. Please wait a few minutes." },
});

router.get("/me", getMyReviews);
router.get("/eligibility/:applicationId", getEligibility);
router.get("/project/:applicationId", getProjectReviews);
router.post("/", submitLimiter, createReview);

router.use(errorHandler);

module.exports = router;
