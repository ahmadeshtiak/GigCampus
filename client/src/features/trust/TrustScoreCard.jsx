// MODULE 3 / FEATURE 6: the public Trust Score.
// One component renders the score everywhere it must appear: the student's CV, the employer's
// company page, the reviews dashboard and the public profile pages.
import { Star } from "lucide-react";
import "./trust.css";

const LABEL_TONE = {
  Excellent: "excellent",
  Good: "good",
  Fair: "fair",
  "Needs attention": "low",
  New: "new",
};

export function Stars({ value = 0, size = 13 }) {
  const filled = Math.round(Number(value) || 0);
  return (
    <span className="rv-stars" aria-label={`${Number(value) || 0} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} size={size} className={star <= filled ? "on" : "off"} aria-hidden="true" />
      ))}
    </span>
  );
}

// Compact pill for the CV header / company header. Hidden when nothing is rated yet so a new
// account is not labelled with a zero.
export function TrustBadge({ trust, label = "Trust Score" }) {
  if (!trust || !trust.reviewCount) return null;
  return (
    <span className={`rv-badge ${LABEL_TONE[trust.label] || "good"}`} title={`${trust.reviewCount} completed-project review(s)`}>
      <Star size={12} aria-hidden="true" />
      <strong>{trust.trustScore}</strong>
      <span className="rv-badge-label">{label}</span>
      <span className="rv-badge-count">({trust.reviewCount})</span>
    </span>
  );
}

export default function TrustScoreCard({ trust, title = "Trust Score", subtitle, showBreakdown = true, editableNote }) {
  const reviewCount = trust?.reviewCount || 0;
  const label = trust?.label || "New";
  const tone = LABEL_TONE[label] || "new";

  return (
    <section className={`rv-trust-card tone-${tone}`}>
      <header>
        <div>
          <p className="rv-eyebrow">{title}</p>
          <h2>
            {reviewCount ? (
              <>
                <strong>{trust.trustScore}</strong>
                <span className="rv-outof">/100</span>
              </>
            ) : (
              <span className="rv-none">No reviews yet</span>
            )}
          </h2>
          {subtitle && <p className="rv-subtitle">{subtitle}</p>}
        </div>
        <span className={`rv-label ${tone}`}>{label}</span>
      </header>

      {reviewCount > 0 ? (
        <>
          <div className="rv-trust-meta">
            <Stars value={trust.averageScore} />
            <span>{trust.averageScore.toFixed(2)} average from {reviewCount} review{reviewCount === 1 ? "" : "s"}</span>
          </div>

          {showBreakdown && (
            <>
              <ul className="rv-distribution">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = trust.distribution?.[star] || 0;
                  const percent = reviewCount ? Math.round((count / reviewCount) * 100) : 0;
                  return (
                    <li key={star}>
                      <span className="rv-dist-star">{star}★</span>
                      <span className="rv-dist-bar" aria-hidden="true"><i style={{ width: `${percent}%` }} /></span>
                      <span className="rv-dist-count">{count}</span>
                    </li>
                  );
                })}
              </ul>

              {trust.wouldWorkAgainRate !== null && trust.wouldWorkAgainRate !== undefined && (
                <p className="rv-recommend">{trust.wouldWorkAgainRate}% would work together again</p>
              )}
            </>
          )}
        </>
      ) : (
        <p className="rv-empty-note">
          A Trust Score appears here after your first completed project, once both sides leave a
          review. New accounts are never penalised for having no history.
        </p>
      )}

      {editableNote && <p className="rv-note">{editableNote}</p>}
    </section>
  );
}
