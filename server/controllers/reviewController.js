const mongoose = require("mongoose");
const Contract = require("../models/Contract");
const Review = require("../models/Review");
const User = require("../models/User");
const CV = require("../models/CV");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

// Helper function to recalculate trust score for a user
async function recalculateTrustScore(userId) {
  const reviews = await Review.find({ reviewedId: userId });
  const totalReviews = reviews.length;
  const avgRating = totalReviews > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews
    : 0;

  // Update User model
  await User.findByIdAndUpdate(userId, {
    trustScore: Math.round(avgRating * 10) / 10,
    totalReviews,
  });

  // Update CV model for students
  await CV.findOneAndUpdate(
    { userId },
    {
      trustScore: Math.round(avgRating * 10) / 10,
      totalReviews,
    }
  );
}

const createReview = asyncHandler(async (req, res) => {
  const { contractId, rating, comment } = req.body;

  if (!mongoose.isValidObjectId(contractId)) {
    throw new HttpError(400, "Invalid contract id.");
  }

  if (typeof rating !== "number" || rating < 1 || rating > 5) {
    throw new HttpError(400, "Rating must be between 1 and 5.");
  }

  if (typeof comment !== "string" || comment.trim().length === 0 || comment.length > 1000) {
    throw new HttpError(400, "Comment must be between 1 and 1000 characters.");
  }

  const contract = await Contract.findById(contractId);
  if (!contract) {
    throw new HttpError(404, "Contract not found.");
  }

  // Check if the contract is finalized (completed)
  if (contract.status !== "Finalized") {
    throw new HttpError(400, "You can only review completed contracts.");
  }

  // Verify the user is a participant in the contract
  const reviewerId = req.user.userId;
  const isEmployer = String(contract.employerId) === reviewerId;
  const isStudent = String(contract.studentId) === reviewerId;

  if (!isEmployer && !isStudent) {
    throw new HttpError(403, "You are not a participant in this contract.");
  }

  // Determine who is being reviewed
  const reviewedId = isEmployer ? contract.studentId : contract.employerId;
  const reviewerRole = isEmployer ? "employer" : "student";

  // Check if the reviewer has already reviewed this contract
  const existingReview = await Review.findOne({ contractId, reviewerId });
  if (existingReview) {
    throw new HttpError(409, "You have already reviewed this contract.");
  }

  // Create the review
  const review = await Review.create({
    contractId,
    reviewerId,
    reviewerRole,
    reviewedId,
    rating,
    comment: comment.trim(),
  });

  // Recalculate trust score for the reviewed user
  await recalculateTrustScore(reviewedId);

  await review.populate("reviewedId", "name email profile.companyName role");

  res.status(201).json({ review });
});

const getUserReviews = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  if (!mongoose.isValidObjectId(userId)) {
    throw new HttpError(400, "Invalid user id.");
  }

  const reviews = await Review.find({ reviewedId: userId })
    .populate("reviewerId", "name profile.companyName role")
    .populate("contractId", "projectTitle")
    .sort({ createdAt: -1 })
    .lean();

  const user = await User.findById(userId).select("trustScore totalReviews role").lean();

  res.json({ reviews, trustScore: user?.trustScore || 0, totalReviews: user?.totalReviews || 0 });
});

const getMyReviewableContracts = asyncHandler(async (req, res) => {
  const userId = req.user.userId;

  const contracts = await Contract.find({
    status: "Finalized",
    $or: [{ employerId: userId }, { studentId: userId }],
  })
    .populate("employerId", "name profile.companyName")
    .populate("studentId", "name")
    .sort({ finalizedAt: -1 })
    .lean();

  // Get existing reviews by the current user
  const existingReviewContractIds = (await Review.find({ reviewerId: userId })
    .select("contractId")
    .lean()).map((r) => String(r.contractId));

  // Filter out contracts that have already been reviewed
  const reviewableContracts = contracts.filter(
    (contract) => !existingReviewContractIds.includes(String(contract._id))
  );

  res.json({ contracts: reviewableContracts });
});

module.exports = {
  createReview,
  getUserReviews,
  getMyReviewableContracts,
};
