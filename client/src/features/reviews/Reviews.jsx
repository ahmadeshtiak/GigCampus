import { useEffect, useState } from "react";
import { Star, Plus, MessageSquare, Check } from "lucide-react";
import api from "../../services/api";
import "./reviews.css";

const formatDate = (date) => new Date(date).toLocaleDateString(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const StarRating = ({ rating, interactive = false, onRate }) => {
  return (
    <div className="star-rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={`star ${star <= rating ? "filled" : ""}`}
          onClick={() => interactive && onRate?.(star)}
          disabled={!interactive}
        >
          <Star size={20} fill={star <= rating ? "currentColor" : "none"} />
        </button>
      ))}
    </div>
  );
};

const TrustScoreBadge = ({ trustScore, totalReviews }) => {
  if (totalReviews === 0) {
    return null;
  }
  return (
    <div className="trust-score-badge">
      <Star size={14} fill="currentColor" />
      <span>{trustScore.toFixed(1)}</span>
      <span className="trust-score-count">({totalReviews} review{totalReviews !== 1 ? "s" : ""})</span>
    </div>
  );
};

export { TrustScoreBadge };

export default function Reviews({ user }) {
  const [reviewableContracts, setReviewableContracts] = useState([]);
  const [selectedContract, setSelectedContract] = useState(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [userReviews, setUserReviews] = useState([]);
  const [trustScore, setTrustScore] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [viewingUserId, setViewingUserId] = useState("");

  const isEmployer = user?.role === "employer";

  useEffect(() => {
    loadReviewableContracts();
    loadUserReviews(user.id);
  }, [user]);

  const loadReviewableContracts = async () => {
    try {
      const { data } = await api.get("/reviews/reviewable");
      setReviewableContracts(data.contracts);
    } catch (err) {
      console.error("Failed to load reviewable contracts:", err);
    }
  };

  const loadUserReviews = async (userId) => {
    try {
      const { data } = await api.get(`/reviews/user/${userId}`);
      setUserReviews(data.reviews);
      setTrustScore(data.trustScore);
      setTotalReviews(data.totalReviews);
      setViewingUserId(userId);
    } catch (err) {
      console.error("Failed to load user reviews:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!selectedContract || rating === 0 || !comment.trim()) {
      setError("Please select a contract, provide a rating, and write a comment.");
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      await api.post("/reviews", {
        contractId: selectedContract._id,
        rating,
        comment: comment.trim(),
      });

      setSuccess("Review submitted successfully!");
      setRating(0);
      setComment("");
      setSelectedContract(null);
      await loadReviewableContracts();
      await loadUserReviews(user.id);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to submit review.");
    } finally {
      setSubmitting(false);
    }
  };

  const getContractPartner = (contract) => {
    if (isEmployer) {
      return contract.studentId?.name || "Student";
    }
    return contract.employerId?.profile?.companyName || contract.employerId?.name || "Employer";
  };

  return (
    <div className="page reviews-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Ratings & Reviews</p>
          <h1>Reviews</h1>
        </div>
      </div>

      {error && <div className="reviews-alert error" role="alert">{error}</div>}
      {success && <div className="reviews-alert success" role="status">{success}</div>}

      <div className="reviews-layout">
        {/* Review Form Section */}
        <section className="reviews-section">
          <h2><MessageSquare size={18} /> Write a Review</h2>
          <p>Rate your experience with completed contracts.</p>

          {reviewableContracts.length === 0 ? (
            <div className="reviews-empty">
              <p>No completed contracts available for review.</p>
            </div>
          ) : (
            <form className="review-form" onSubmit={handleSubmitReview}>
              <label>Select a completed contract
                <select
                  value={selectedContract?._id || ""}
                  onChange={(e) => {
                    const contract = reviewableContracts.find((c) => c._id === e.target.value);
                    setSelectedContract(contract || null);
                  }}
                  required
                >
                  <option value="">Choose a contract...</option>
                  {reviewableContracts.map((contract) => (
                    <option key={contract._id} value={contract._id}>
                      {contract.projectTitle} - {getContractPartner(contract)}
                    </option>
                  ))}
                </select>
              </label>

              <label>Your rating
                <StarRating rating={rating} interactive onRate={setRating} />
              </label>

              <label>Your review
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience working with this person..."
                  rows={4}
                  maxLength={1000}
                  required
                />
                <small>{comment.length}/1000 characters</small>
              </label>

              <button type="submit" className="button primary" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Review"}
              </button>
            </form>
          )}
        </section>

        {/* My Reviews Section */}
        <section className="reviews-section">
          <h2><Star size={18} /> My Trust Score</h2>
          {totalReviews > 0 ? (
            <div className="trust-score-display">
              <div className="trust-score-big">
                <Star size={32} fill="currentColor" />
                <span>{trustScore.toFixed(1)}</span>
              </div>
              <p className="trust-score-text">
                Based on {totalReviews} review{totalReviews !== 1 ? "s" : ""}
              </p>
            </div>
          ) : (
            <p className="reviews-empty">No reviews yet. Complete contracts to receive reviews!</p>
          )}

          <h3>Reviews received</h3>
          {loading ? (
            <p>Loading reviews...</p>
          ) : userReviews.length === 0 ? (
            <p className="reviews-empty">No reviews received yet.</p>
          ) : (
            <div className="reviews-list">
              {userReviews.map((review) => (
                <article className="review-card" key={review._id}>
                  <div className="review-header">
                    <div>
                      <strong>{review.reviewerId?.profile?.companyName || review.reviewerId?.name}</strong>
                      <small>{review.reviewerId?.role}</small>
                    </div>
                    <span className="review-date">{formatDate(review.createdAt)}</span>
                  </div>
                  <StarRating rating={review.rating} />
                  <p className="review-comment">{review.comment}</p>
                  {review.contractId && (
                    <small className="review-contract">Project: {review.contractId.projectTitle}</small>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
