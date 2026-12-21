// MODULE 3 / FEATURE 6: "Trust & reviews" dashboard, used by students and employers.
// Shows the account's public Trust Score, the finished projects waiting for this party's review,
// the reviews received and the reviews written.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, MessageSquareQuote, ShieldCheck, Star } from "lucide-react";
import api from "../../services/api";
import TrustScoreCard, { Stars } from "./TrustScoreCard";
import ReviewForm from "./ReviewForm";
import "./trust.css";

const fmtDate = (value) => (value
  ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
  : "");

function ReviewItem({ review, showAuthor }) {
  return (
    <li className="rv-review">
      <div className="rv-review-head">
        <div>
          <strong>{showAuthor ? review.author?.displayName || "GigCampus member" : review.project?.title || "Project"}</strong>
          <span className="rv-review-project">
            {showAuthor ? review.project?.title : "Review you wrote"}
            {review.project?.completedAt ? ` · ${fmtDate(review.project.completedAt)}` : ""}
          </span>
        </div>
        <div className="rv-review-score">
          <Stars value={review.score} size={13} />
          <span>{review.score}/5</span>
        </div>
      </div>
      {review.comment && <p className="rv-review-comment">“{review.comment}”</p>}
      {review.wouldWorkAgain === true && (
        <span className="rv-would"><Check size={12} /> Would work together again</span>
      )}
    </li>
  );
}

export default function Reviews({ user }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTarget, setActiveTarget] = useState(null);
  const [flash, setFlash] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await api.get("/project-reviews/me");
      setData(response.data);
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load your reviews.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isEmployer = (user?.role || data?.role) === "employer";
  const pending = data?.pending || [];

  return (
    <div className="rv-page">
      <header className="rv-page-head">
        <div>
          <p className="rv-eyebrow">Two-way ratings</p>
          <h1>Trust &amp; reviews</h1>
          <p className="rv-page-sub">
            After a project finishes, both sides rate each other from 1 to 5 stars. The reviews
            combine into the public Trust Score on {isEmployer ? "your company page" : "your CV"}.
          </p>
        </div>
        {data?.publicProfilePath && (
          <Link className="rv-public-link" to={data.publicProfilePath}>
            View my public page <ArrowUpRight size={15} />
          </Link>
        )}
      </header>

      {flash && <p className="rv-flash"><Check size={14} /> {flash}</p>}
      {error && <p className="rv-error">{error}</p>}
      {loading && <p className="rv-loading">Loading your reviews…</p>}

      {!loading && data && (
        <>
          <div className="rv-grid">
            <TrustScoreCard
              trust={data.trust}
              title={isEmployer ? "Company Trust Score" : "Your Trust Score on your CV"}
              subtitle={isEmployer
                ? "Shown on your company page to students deciding whether to apply."
                : "Shown on your public CV to employers reviewing your application."}
              editableNote="The score is smoothed with a small prior, so one review cannot make an account look perfect or ruined."
            />

            <section className="rv-panel">
              <header>
                <h2><Star size={16} /> Waiting for your review</h2>
                <span>{pending.length}</span>
              </header>

              {pending.length === 0 ? (
                <p className="rv-empty">
                  Nothing to review right now. A project appears here once every payment for it is
                  released, which marks it as finished for both sides.
                </p>
              ) : (
                <ul className="rv-pending">
                  {pending.map((item) => (
                    <li key={item.applicationId}>
                      <div>
                        <strong>{item.project.title || "Completed project"}</strong>
                        <span>
                          {isEmployer ? "Student" : "Company"}: {item.counterpart.name}
                          {item.project.completedAt ? ` · finished ${fmtDate(item.project.completedAt)}` : ""}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="rv-primary"
                        onClick={() => setActiveTarget(item)}
                      >
                        Write review
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {activeTarget && (
            <ReviewForm
              target={{ ...activeTarget, role: isEmployer ? "employer" : "student" }}
              onCancel={() => setActiveTarget(null)}
              onSubmitted={(result) => {
                setActiveTarget(null);
                setFlash(result?.message || "Review published.");
                load();
              }}
            />
          )}

          <div className="rv-grid">
            <section className="rv-panel">
              <header>
                <h2><MessageSquareQuote size={16} /> Reviews you received</h2>
                <span>{data.received.length}</span>
              </header>
              {data.received.length === 0 ? (
                <p className="rv-empty">
                  No reviews yet. {isEmployer
                    ? "Students rate your company once their final payment is released."
                    : "Employers rate you once your final payment is released."}
                </p>
              ) : (
                <ul className="rv-list">
                  {data.received.map((review) => (
                    <ReviewItem key={review.id} review={review} showAuthor />
                  ))}
                </ul>
              )}
            </section>

            <section className="rv-panel">
              <header>
                <h2><ShieldCheck size={16} /> Reviews you wrote</h2>
                <span>{data.given.length}</span>
              </header>
              {data.given.length === 0 ? (
                <p className="rv-empty">You have not reviewed anyone yet.</p>
              ) : (
                <ul className="rv-list">
                  {data.given.map((review) => (
                    <ReviewItem key={review.id} review={review} showAuthor={false} />
                  ))}
                </ul>
              )}
            </section>
          </div>

          <p className="rv-footnote">
            Every review is tied to a real finished project on GigCampus, so a Trust Score cannot be
            bought or faked. Scores are public; comments are public too but attributed only to the
            reviewer's display name.
          </p>
        </>
      )}
    </div>
  );
}
