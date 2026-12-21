// MODULE 3 / FEATURE 6: the two-way review form (1-5 stars + optional detail).
// Used by both parties: the employer rates the student, the student rates the employer.
import { useState } from "react";
import { Star, X } from "lucide-react";
import api from "../../services/api";

const CATEGORY_LABELS = {
  communication: "Communication",
  quality: "Quality of work",
  timeliness: "Timeliness",
  professionalism: "Professionalism",
};

function StarPicker({ value, onChange, size = 22, label }) {
  return (
    <div className="rv-picker" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} star${star === 1 ? "" : "s"}`}
          className={star <= value ? "on" : "off"}
          onClick={() => onChange(star)}
        >
          <Star size={size} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

const SCORE_WORDS = { 1: "Poor", 2: "Below expectations", 3: "Met expectations", 4: "Very good", 5: "Outstanding" };

export default function ReviewForm({ target, onSubmitted, onCancel }) {
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [recommend, setRecommend] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [categories, setCategories] = useState({ communication: 0, quality: 0, timeliness: 0, professionalism: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isEmployer = target.role === "employer";
  const subject = target.counterpart?.name || "the other party";

  async function submit(event) {
    event.preventDefault();
    if (!score) {
      setError("Choose a rating from 1 to 5 stars first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const payload = {
        applicationId: target.applicationId,
        score,
        comment: comment.trim(),
        wouldWorkAgain: recommend,
        categories: showDetail
          ? Object.fromEntries(Object.entries(categories).filter(([, value]) => value > 0))
          : undefined,
      };
      const { data } = await api.post("/project-reviews", payload);
      onSubmitted?.(data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The review could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="rv-form" onSubmit={submit}>
      <div className="rv-form-head">
        <div>
          <p className="rv-eyebrow">{target.project?.title || "Completed project"}</p>
          <h3>Rate {subject}</h3>
          <p className="rv-form-sub">
            {isEmployer
              ? "Your review appears on this student's CV as part of their public Trust Score."
              : "Your review appears on this company's page. It is public but your comment is attributed to you."}
          </p>
        </div>
        {onCancel && (
          <button type="button" className="rv-close" aria-label="Close review form" onClick={onCancel}>
            <X size={16} />
          </button>
        )}
      </div>

      <div className="rv-form-row">
        <StarPicker value={score} onChange={setScore} label={`Rating for ${subject}`} />
        <span className="rv-score-word">{score ? SCORE_WORDS[score] : "Tap a star"}</span>
      </div>

      <label className="rv-field">
        <span>{isEmployer ? "What did they do well? (optional)" : "How was the project experience? (optional)"}</span>
        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          rows={4}
          maxLength={1000}
          placeholder={isEmployer
            ? "Delivered the dashboard early, documented the API, easy to communicate with…"
            : "Clear briefs, paid on time, gave useful feedback…"}
        />
        <small>{comment.length}/1000 · Be specific and fair. Abusive reviews can be hidden by an admin.</small>
      </label>

      <button type="button" className="rv-link" onClick={() => setShowDetail((value) => !value)}>
        {showDetail ? "− Hide detailed ratings" : "+ Add detailed ratings (optional)"}
      </button>

      {showDetail && (
        <div className="rv-categories">
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
            <div className="rv-category" key={key}>
              <span>{label}</span>
              <StarPicker
                value={categories[key]}
                onChange={(value) => setCategories((current) => ({ ...current, [key]: value }))}
                size={15}
                label={label}
              />
            </div>
          ))}
        </div>
      )}

      <label className="rv-check">
        <input
          type="checkbox"
          checked={recommend === true}
          onChange={(event) => setRecommend(event.target.checked ? true : null)}
        />
        <span>
          {isEmployer ? "I would hire this student again" : "I would work with this company again"}
        </span>
      </label>

      {error && <p className="rv-error">{error}</p>}

      <div className="rv-form-actions">
        <button type="submit" className="rv-primary" disabled={busy}>
          {busy ? "Publishing…" : "Publish review"}
        </button>
        {onCancel && (
          <button type="button" className="rv-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        )}
        <span className="rv-once-note">One review per project — it cannot be edited after publishing.</span>
      </div>
    </form>
  );
}
