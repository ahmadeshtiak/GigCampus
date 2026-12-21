const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { errorHandler } = require("../middleware/errorHandler");
const {
  createReview,
  getUserReviews,
  getMyReviewableContracts,
} = require("../controllers/reviewController");

const router = express.Router();

router.use(authMiddleware);

router.post("/", createReview);
router.get("/reviewable", getMyReviewableContracts);
router.get("/user/:userId", getUserReviews);

router.use(errorHandler);

module.exports = router;
