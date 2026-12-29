//m2-f2
//Add a new field 1 m2-f2- Add Minimum ATS Score field - src-features-applic-lib + src-feature-applications-Employerapplications.jsx
/*  change color ats score - f2-m2 */
//Display ATS Matched Skills Count -f2-m2
//sort by ats score

import { useCallback, useEffect, useMemo, useState } from "react";
import { GraduationCap, Lock, RefreshCw, Search, Sparkles, Star, X } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import {
  EMPTY_FILTERS,
  RATING_OPTIONS,
  SORT_OPTIONS,
  STATUSES,
  filterApplications,
  getMajorOptions,
  groupByStatus,
  hasActiveFilters,
  sortApplications,
} from "./lib/applicantFilters";
import "./employerApplications.css";

// MODULE 2 / FEATURE 3: Employer hiring dashboard.
// Employers filter applicants by major, past rating and application date, then drag each
// candidate card between the five hiring stages. Each drop saves through the existing
// PATCH /api/applications/:id/status endpoint, so the student's own board updates too.

const STATUS_HINTS = {
  Applied: "New applicants",
  Shortlisted: "Worth a closer look",
  Interviewing: "Conversations in progress",
  Hired: "Offers accepted",
  Rejected: "Not moving forward",
};

const formatDate = (date) =>
  new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || "Something went wrong. Please try again.";

const isScore = (value) => typeof value === "number" && Number.isFinite(value);

// ATS match score color thresholds // change color ats
const scoreTone = (score) => (score >= 75 ? "high" : score >= 50 ? "mid" : "low"); //change score - color changes


function RatingStars({ value, onRate, disabled }) {
  return (
    <div className="ek-stars" role="group" aria-label="Rate this hire from 1 to 5">
      {[1, 2, 3, 4, 5].map((score) => (
        <button
          key={score}
          type="button"
          disabled={disabled}
          onClick={() => onRate(score)}
          aria-label={`Rate ${score} out of 5`}
          aria-pressed={value === score}
        >
          <Star size={16} className={score <= (value || 0) ? "is-filled" : ""} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

function ApplicantCard({
  application,
  pending,
  dragging,
  recalculating,
  rating,
  onDragStart,
  onDragEnd,
  onMove,
  onRecalculate,
  onRate,
}) {
  const student = application.studentId;
  const { average, count } = application.pastRating || { average: null, count: 0 };
  const hasScore = isScore(application.matchScore);
  // Freemium / M2.2: free employers see a keyword overlap count, SME Pro sees the AI score.
  const keywordCount = application.keywordOverlapCount ?? 0;
  const keywordTotal = application.keywordOverlapTotal ?? 0;

  return (
    <article
      className={`ek-card${dragging ? " is-dragging" : ""}${pending ? " is-pending" : ""}`}
      draggable={!pending}
      onDragStart={(event) => onDragStart(event, application._id)}
      onDragEnd={onDragEnd}
    >
      <header className="ek-card-head">
        <div>
          <h3>{student?.name || "Student"}</h3>
          {student?.email && <p className="ek-muted">{student.email}</p>}
        </div>
        {hasScore ? (
          <span className={`ek-score ek-score-${scoreTone(application.matchScore)}`} title="AI semantic match (SME Pro)">
            {application.matchScore}%
          </span>
        ) : keywordTotal > 0 ? (
          <span className="ek-keyword" title="Keyword tag overlap (free plan)">
            {keywordCount}/{keywordTotal} skills
          </span>
        ) : null}
      </header>

      <p className="ek-gig">{application.gigId?.title || "Opportunity"}</p>

      <div className="ek-chips">
        <span className="ek-chip" title="Major">
          <GraduationCap size={13} aria-hidden="true" />
          {application.major || "Major not listed"}
        </span>
        <span className="ek-chip" title="Average of ratings from previous hires">
          <Star size={13} className={count > 0 ? "is-filled" : ""} aria-hidden="true" />
          {count > 0 ? `${average.toFixed(1)} (${count})` : "No past ratings"}
        </span>
      </div>

      <p className="ek-muted ek-date">Applied {formatDate(application.createdAt)}</p>

      {application.status === "Hired" && (
        <>
          <div className="ek-rate">
            <span>{application.rating?.score ? "Your rating" : "Rate this hire"}</span>
            <RatingStars value={application.rating?.score} disabled={rating} onRate={(score) => onRate(application, score)} />
          </div>
          <Link className="ek-assign-work" to="/employer/milestones" state={{ applicationId: application._id }}>
            Assign project work
          </Link>
        </>
      )}

      <details className="ek-ats">
        <summary>ATS details{hasScore ? " (AI)" : " (keyword)"}</summary>

        {hasScore && application.matchSummary && (
          <p className="ek-summary">{application.matchSummary}</p>
        )}
        <p>{application.matchExplanation || "No matching explanation available."}</p>
        
        {/* Matched skills */}
        <p><strong>Matched:</strong> {application.matchedSkills?.length ? application.matchedSkills.join(", ") : "None"}</p>
        
        {/* Missing skills */}        
        <p><strong>Missing:</strong> {application.missingSkills?.length ? application.missingSkills.join(", ") : "None"}</p>
        
        {/* Display ATS Matched Skills Count */}
        {/* Matched skills count */}
        {/* <p><strong>Matched:</strong> {application.matchedSkills?.length || 0} </p> */} 
        
        {keywordTotal > 0 && (
          <p className="ek-muted">Keyword tag overlap: {keywordCount} of {keywordTotal}.</p>
        )}

        {hasScore ? (
          <button type="button" onClick={() => onRecalculate(application)} disabled={recalculating}>
            {recalculating ? "Re-evaluating…" : "Re-evaluate with AI"}
          </button>
        ) : (
          <Link className="ek-ats-upsell" to="/upgrade">
            <Lock size={13} /> SME Pro: full AI match score, 2-sentence summary &amp; 1-click re-evaluation
          </Link>
        )}
      </details>

      {/* Keyboard and touch alternative to dragging. */}
      <label className="ek-move">
        <span>Move to</span>
        <select
          value={application.status}
          disabled={pending}
          onChange={(event) => onMove(application._id, event.target.value)}
          aria-label={`Move ${student?.name || "candidate"} to another stage`}
        >
          {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
        </select>
      </label>
    </article>
  );
}

export default function EmployerApplications() {
  const [applications, setApplications] = useState([]);
  // Freemium / M2.2: which ATS mode the server is giving this employer.
  const [atsPlan, setAtsPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sortByStatus, setSortByStatus] = useState({});

  const [draggingId, setDraggingId] = useState("");
  const [dragOverStatus, setDragOverStatus] = useState("");
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const [recalculatingId, setRecalculatingId] = useState("");
  const [ratingId, setRatingId] = useState("");

  const loadApplications = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    try {
      const { data } = await api.get("/applications/employer");
      setApplications(data.applications);
      if (data.ats) setAtsPlan(data.ats);
      setError("");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get("/applications/employer")
      .then(({ data }) => {
        if (active) {
          setApplications(data.applications);
          if (data.ats) setAtsPlan(data.ats);
        }
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const setFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));

  const majorOptions = useMemo(() => getMajorOptions(applications), [applications]);
  const visible = useMemo(() => filterApplications(applications, filters), [applications, filters]);
  const columns = useMemo(() => {
    const groups = groupByStatus(visible);
    return Object.fromEntries(STATUSES.map((status) => [
      status,
      sortApplications(groups[status], sortByStatus[status] || "ats"),
    ]));
  }, [visible, sortByStatus]);
  const filtering = hasActiveFilters(filters);

  const setPending = (id, isPending) =>
    setPendingIds((current) => {
      const next = new Set(current);
      if (isPending) next.add(id);
      else next.delete(id);
      return next;
    });

  // Update the board first so the card lands instantly, then save. If the save fails the card
  // goes back to its old column and the reason is shown.
  async function moveApplication(id, status) {
    const application = applications.find((item) => item._id === id);
    if (!application || application.status === status || pendingIds.has(id)) return;

    const previousStatus = application.status;
    const applyStatus = (value) =>
      setApplications((current) => current.map((item) => (item._id === id ? { ...item, status: value } : item)));

    applyStatus(status);
    setPending(id, true);
    setError("");
    try {
      await api.patch(`/applications/${id}/status`, { status });
    } catch (requestError) {
      applyStatus(previousStatus);
      setError(getErrorMessage(requestError));
    } finally {
      setPending(id, false);
    }
  }

  async function recalculateMatch(application) {
    setRecalculatingId(application._id);
    setError("");
    try {
      const { data } = await api.post(`/applications/${application._id}/recalculate-match`);
      const { matchScore, matchExplanation, matchSummary, matchedSkills, missingSkills, matchEvaluatedAt } = data.application;
      setApplications((current) => current.map((item) =>
        item._id === application._id
          ? { ...item, matchScore, matchExplanation, matchSummary, matchedSkills, missingSkills, matchEvaluatedAt }
          : item
      ));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setRecalculatingId("");
    }
  }

  async function rateHire(application, score) {
    setRatingId(application._id);
    setError("");
    try {
      const { data } = await api.put(`/applications/${application._id}/rating`, { score });
      setApplications((current) => current.map((item) =>
        item._id === application._id ? { ...item, rating: data.application.rating } : item
      ));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setRatingId("");
    }
  }

  // ---- Drag and drop (native HTML5) ----
  function handleDragStart(event, id) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
    setDraggingId(id);
  }

  function handleDragEnd() {
    setDraggingId("");
    setDragOverStatus("");
  }

  function handleDragOver(event, status) {
    if (!draggingId) return;
    event.preventDefault(); // Required: without it the browser will not allow a drop here.
    event.dataTransfer.dropEffect = "move";
    if (dragOverStatus !== status) setDragOverStatus(status);
  }

  function handleDragLeave(event, status) {
    // dragleave also fires when moving over a child element; only clear when truly leaving.
    if (!event.currentTarget.contains(event.relatedTarget) && dragOverStatus === status) setDragOverStatus("");
  }

  function handleDrop(event, status) {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain") || draggingId;
    setDraggingId("");
    setDragOverStatus("");
    if (id) moveApplication(id, status);
  }

  return (
    <div className="ek-page">
      <div className="ek-heading">
        <div>
          <h1>Applicants</h1>
          <p className="ek-subtitle">Filter candidates, then drag each card to its hiring stage.</p>
        </div>
        <button type="button" className="ek-refresh" onClick={() => loadApplications(true)} disabled={refreshing}>
          <RefreshCw size={15} className={refreshing ? "ek-spin" : ""} aria-hidden="true" />
          {refreshing ? "Updating" : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="ek-alert" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => loadApplications(true)}>Reload</button>
        </div>
      )}

      {loading ? (
        <p className="ek-message">Loading applicants…</p>
      ) : applications.length === 0 ? (
        <div className="ek-message">
          <strong>{error ? "Applicants could not be loaded." : "No applicants yet"}</strong>
          {!error && <p>Student applications to your gigs will appear here.</p>}
        </div>
      ) : (
        <>
          <section className="ek-filters" aria-label="Filter applicants">
            <label className="ek-field ek-field-search">
              <span>Search</span>
              <div>
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  value={filters.search}
                  onChange={(event) => setFilter("search", event.target.value)}
                  placeholder="Name, email or gig"
                />
              </div>
            </label>

            <label className="ek-field">
              <span>Major</span>
              <select value={filters.major} onChange={(event) => setFilter("major", event.target.value)}>
                <option value="">All majors</option>
                {majorOptions.map((major) => <option key={major} value={major}>{major}</option>)}
              </select>
            </label>

            <label className="ek-field">
              <span>Past rating</span>
              <select value={filters.rating} onChange={(event) => setFilter("rating", event.target.value)}>
                {RATING_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>

            <label className="ek-field"> 
              <span>Applied from</span>
              <input type="date" value={filters.from} max={filters.to || undefined} onChange={(event) => setFilter("from", event.target.value)} />
            </label>
            


            {/* add a new field 2 m2-f2*/}
            {/* Minimum ATS Score filter - Add Minimum ATS Score field */}
            {/* <label className="ek-field">
              <span>Minimum ATS Score</span>
              <input
                type="number"
                min="0"
                max="100"
                value={filters.minScore}
                onChange={(event) => setFilter("minScore", event.target.value)}
              />
            </label>
            */}

            {/* add a new field 2 m2-f2*/}
            {/* Add Hired Applicants Filter 2 / add applicant filter 2*/}
            {/* Status filter dropdown */}
            {/* Status field dropdown - Status filter dropdown */}
            {/*<option value="Hired">Hired</option> - for only Hired */}
            {/* {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)} - for all */}
            
            {/*
            <label className="ek-field">
              <span>Status</span>
              <select
              value={filters.status}
              onChange={(event) => setFilter("status", event.target.value)}
            >
            <option value="">All applicants</option>
            <option value="Hired">Hired</option> 
            {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)} 
            </select>
            </label>
            */} 


            <label className="ek-field">
              <span>Applied to</span>
              <input type="date" value={filters.to} min={filters.from || undefined} onChange={(event) => setFilter("to", event.target.value)} />
            </label>

            {filtering && (
              <button type="button" className="ek-clear" onClick={() => setFilters(EMPTY_FILTERS)}>
                <X size={14} aria-hidden="true" /> Clear
              </button>
            )}
          </section>

          <p className="ek-count" aria-live="polite">
            Showing {visible.length} of {applications.length} applicant{applications.length === 1 ? "" : "s"}
          </p>

          {filtering && visible.length === 0 && (
            <p className="ek-message">No applicants match these filters. Try widening them.</p>
          )}

          {/* Freemium / M2.2: keyword overlap on free, AI score + summary on SME Pro. */}
          {atsPlan && (
            <div className={`ek-ats-banner${atsPlan.semantic ? " is-pro" : ""}`}>
              {atsPlan.semantic ? (
                <span><Sparkles size={14} /> {atsPlan.tier}: AI semantic match score, 2-sentence summaries and 1-click re-evaluation are on.</span>
              ) : (
                <>
                  <span><Lock size={14} /> Free plan: applicants show a keyword overlap count only.</span>
                  <Link to="/upgrade">Unlock AI match score &amp; summaries with SME Pro</Link>
                </>
              )}
            </div>
          )}

          <div className="ek-board" aria-label="Hiring pipeline">
            {STATUSES.map((status) => (
              <section
                key={status}
                className={`ek-column ek-${status.toLowerCase()}${dragOverStatus === status ? " is-over" : ""}`}
                aria-label={`${status}: ${columns[status].length}`}
                onDragOver={(event) => handleDragOver(event, status)}
                onDragLeave={(event) => handleDragLeave(event, status)}
                onDrop={(event) => handleDrop(event, status)}
              >
                <header className="ek-column-head">
                  <div>
                    <span className="ek-dot" aria-hidden="true" />
                    <h2>{status}</h2>
                    <span className="ek-column-count">{columns[status].length}</span>
                  </div>
                  <p>{STATUS_HINTS[status]}</p>
                  <label className="ek-column-sort">
                    <span>Sort</span>
                    <select
                      value={sortByStatus[status] || "ats"}
                      onChange={(event) => setSortByStatus((current) => ({ ...current, [status]: event.target.value }))}
                      aria-label={`Sort ${status} applicants`}
                    >
                      {SORT_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                </header>

                <div className="ek-column-cards">
                  {columns[status].length === 0 ? (
                    <p className="ek-column-empty">{draggingId ? "Drop here" : "No candidates"}</p>
                  ) : columns[status].map((application) => (
                    <ApplicantCard
                      key={application._id}
                      application={application}
                      pending={pendingIds.has(application._id)}
                      dragging={draggingId === application._id}
                      recalculating={recalculatingId === application._id}
                      rating={ratingId === application._id}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onMove={moveApplication}
                      onRecalculate={recalculateMatch}
                      onRate={rateHire}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
