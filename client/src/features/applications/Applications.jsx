import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BriefcaseBusiness, Clock3, RefreshCw, Search } from "lucide-react";
import api from "../../services/api";
import "./applications.css";

// 23101106-Application Kanban Board — MODULE 2 / FEATURE 1.
// To add a 6th column (for example "Completed") you must change FOUR things, in this order:
//   1. this STATUSES array              (client/src/features/applications/Applications.jsx)
//   2. STATUS_HINTS below                (the one-line hint under each column title)
//   3. APPLICATION_STATUSES in server/models/Application.js (the database enum)
//   4. the colour rule in applications.css  (.status-completed)
// Nothing else in the board code needs to change — the columns are built by mapping STATUSES.
// MODULE 2 / FEATURE 1: Keep these labels aligned with the backend application status enum.
const STATUSES = ["Applied", "Shortlisted", "Interviewing", "Hired", "Rejected"];
const STATUS_HINTS = {
  Applied: "Your applications are in",
  Shortlisted: "You're on their shortlist",
  Interviewing: "Conversations in progress",
  Hired: "Offers and next steps",
  Rejected: "Keep going — new roles await",
};

const formatDate = (date) => new Date(date).toLocaleDateString(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || "Something went wrong. Please try again.";

// 23101106-Application Kanban Board: THE board component. It renders one <section> per status
// and one <article class="application-card"> per application, so the columns are automatic.
// MODULE 2 / FEATURE 1: Student dashboard board; refreshes statuses from the API.
export function ApplicationBoard() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadApplications = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    try {
      const { data } = await api.get("/applications");
      setApplications(data.applications);
      setLastUpdated(new Date());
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
    api.get("/applications")
      .then(({ data }) => {
        if (!active) return;
        setApplications(data.applications);
        setLastUpdated(new Date());
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    // MODULE 2 / FEATURE 1: Poll for employer status changes while the board stays open.
    const intervalId = window.setInterval(() => loadApplications(true), 30000);
    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") loadApplications(true);
    };
    document.addEventListener("visibilitychange", refreshOnFocus);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, [loadApplications]);

  const filteredApplications = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return applications;
    return applications.filter(({ gigId }) =>
      [gigId?.title, gigId?.companyName, gigId?.employerId?.name]
        .some((value) => value?.toLowerCase().includes(query))
    );
  }, [applications, search]);

  const counts = useMemo(
    () => Object.fromEntries(STATUSES.map((status) => [
      status,
      applications.filter((application) => application.status === status).length,
    ])),
    [applications]
  );

  return (
    <div className="page applications-page">
      <div className="page-heading applications-heading">
        <div>
          <p className="eyebrow">Your job search</p>
          <h1>My applications</h1>
          <p className="applications-subtitle">Keep track of every opportunity, all in one place.</p>
        </div>
        <button
          type="button"
          className="applications-refresh"
          onClick={() => loadApplications(true)}
          disabled={refreshing}
        >
          <RefreshCw size={16} className={refreshing ? "applications-spin" : ""} />
          {refreshing ? "Updating" : "Refresh"}
        </button>
      </div>

      {/* 23101106-Application Kanban Board: the count strip above the board. Adding a status to
          STATUSES adds a chip here automatically as well. */}
      <div className="application-summary" aria-label="Application status totals">
        {STATUSES.map((status) => (
          <div className={`application-summary-item status-${status.toLowerCase()}`} key={status}>
            <span>{status}</span>
            <strong>{counts[status] || 0}</strong>
          </div>
        ))}
      </div>

      <div className="application-toolbar">
        <label className="application-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search role or company"
            aria-label="Search applications by role or company"
          />
        </label>
        <span className="application-updated" aria-live="polite">
          {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}
        </span>
      </div>

      {error && (
        <div className="application-alert" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => loadApplications(true)}>Try again</button>
        </div>
      )}

      {loading ? (
        <div className="application-board-message">Loading your applications…</div>
      ) : error && applications.length === 0 ? (
        <div className="application-board-message">Your applications could not be loaded. Try again above.</div>
      ) : applications.length === 0 ? (
        <div className="application-empty">
          <span className="application-empty-icon"><BriefcaseBusiness size={24} /></span>
          <h2>Your next opportunity starts here</h2>
          <p>Apply to a gig and it will appear on your board so you can follow its progress.</p>
          <Link className="application-primary-link" to="/gigs">Explore gigs <ArrowUpRight size={16} /></Link>
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="application-board-message">No applications match “{search}”.</div>
      ) : (
        // 23101106-Application Kanban Board: the Kanban columns themselves.
        <div className="application-board" aria-label="Application Kanban board">
          {STATUSES.map((status) => {
            const columnApplications = filteredApplications.filter((application) => application.status === status);
            return (
              <section className={`application-column status-${status.toLowerCase()}`} key={status} aria-label={`${status}: ${columnApplications.length}`}>
                <header className="application-column-header">
                  <div>
                    <span className="application-status-dot" />
                    <h2>{status}</h2>
                    <span className="application-column-count">{columnApplications.length}</span>
                  </div>
                  <p>{STATUS_HINTS[status]}</p>
                </header>
                <div className="application-column-cards">
                  {columnApplications.length === 0 ? (
                    <p className="application-column-empty">No applications here yet</p>
                  ) : columnApplications.map((application) => {
                    const gig = application.gigId;
                    return (
                      <article className="application-card" key={application._id}>
                        <div className="application-card-top">
                          <span>{gig?.companyName || gig?.employerId?.name || "GigCampus opportunity"}</span>
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </div>
                        <h3>{gig?.title || "Opportunity no longer available"}</h3>
                        <p className="application-card-meta">
                          {[gig?.jobType, gig?.location].filter(Boolean).join(" · ") || "Gig application"}
                        </p>
                        <div className="application-card-date">
                          <Clock3 size={14} aria-hidden="true" />
                          Applied {formatDate(application.createdAt)}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

// MODULE 2 / FEATURE 4: The explore-gigs page moved to its own file so it can own
// the search, filter, sort and pagination state. Re-exported here for existing imports.
export { default as ExploreGigs } from "../gigs/ExploreGigs";

export function EmployerApplications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  // MODULE 2 / FEATURE 2: Track ATS recalculation for each application.
  const [matchBusyId, setMatchBusyId] = useState("");

  // MODULE 2 / FEATURE 2: Store the employer's preferred ATS sorting direction.
  const [matchSortOrder, setMatchSortOrder] = useState("high-to-low");

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/applications/employer");
      setApplications(data.applications);
      setError("");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get("/applications/employer")
      .then(({ data }) => {
        if (active) setApplications(data.applications);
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
  }, [loadApplications]);

  // MODULE 2 / FEATURE 1: Send an employer's selected board status to the API.
  async function updateStatus(application, status) {
    setBusyId(application._id);
    setError("");
    try {
      const { data } = await api.patch(`/applications/${application._id}/status`, { status });
      setApplications((current) => current.map((item) => item._id === application._id ? data.application : item));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusyId("");
    }
  }

  // MODULE 2 / FEATURE 2: Recalculate ATS using the applicant's latest CV.
  async function recalculateMatch(application) {
    setMatchBusyId(application._id);
    setError("");

    try {
      const { data } = await api.post(
        `/applications/${application._id}/recalculate-match`
      );

      setApplications((current) =>
        current.map((item) =>
          item._id === application._id ? data.application : item
        )
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setMatchBusyId("");
    }
  }

  // ---- Module 2 / Feature 2: Rank applicants by ATS score, with unevaluated applications last. ----
  const rankedApplications = useMemo(() => [...applications].sort((first, second) => {
    const firstScore = typeof first.matchScore === "number" && Number.isFinite(first.matchScore)
      ? first.matchScore
      : -1;
    const secondScore = typeof second.matchScore === "number" && Number.isFinite(second.matchScore)
      ? second.matchScore
      : -1;

    if (firstScore === -1 && secondScore !== -1) return 1;
    if (secondScore === -1 && firstScore !== -1) return -1;

    if (firstScore !== secondScore) {
      return matchSortOrder === "high-to-low"
        ? secondScore - firstScore
        : firstScore - secondScore;
    }

    return new Date(second.createdAt || 0) - new Date(first.createdAt || 0);
  }), [applications, matchSortOrder]);

  return (
    <div className="gc-page">
      <div className="gc-page-head">
        <div>
          <h1>Applications</h1>
          <p className="gc-subtitle">Review candidates and update their application status.</p>
        </div>
      </div>

      {error && <div className="application-alert" role="alert"><span>{error}</span><button type="button" onClick={loadApplications}>Try again</button></div>}

      {/* MODULE 2 / FEATURE 2: Allow employers to sort applicants by ATS match score. */}
      {!loading && applications.length > 0 && (
        <div style={{
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "center",
          gap: 10,
          marginBottom: 14,
          flexWrap: "wrap",
        }}>
          <label htmlFor="ats-sort-order" style={{
            fontSize: 13,
            fontWeight: 600,
            color: "var(--gc-muted)",
          }}>
            Sort applicants by ATS:
          </label>

          <select
            id="ats-sort-order"
            value={matchSortOrder}
            onChange={(event) => setMatchSortOrder(event.target.value)}
            style={{
              padding: "9px 12px",
              border: "1px solid #dbe1ee",
              borderRadius: 7,
              background: "#fff",
              color: "#334155",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              outline: "none",
            }}
          >
            <option value="high-to-low">Highest to Lowest</option>
            <option value="low-to-high">Lowest to Highest</option>
          </select>
        </div>
      )}

      <div className="gc-table-wrap">
        {loading ? <p className="gc-loading">Loading applications…</p> : error && applications.length === 0 ? (
          <div className="gc-empty"><p>Applications could not be loaded. Try again above.</p></div>
        ) : applications.length === 0 ? (
          <div className="gc-empty">
            <p style={{ fontWeight: 600 }}>No applications yet</p>
            <p className="gc-dim" style={{ marginTop: 4, fontSize: 14, color: "var(--gc-muted)" }}>Student applications will appear here.</p>
          </div>
        ) : (
          <table className="gc-table">
            {/* MODULE 2 / FEATURE 2: Added ATS Match column to the employer application table. */}
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Opportunity</th>
                <th>ATS Match</th>
                <th>Applied</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rankedApplications.map((application) => {
                // MODULE 2 / FEATURE 2: Read ATS matching results returned by the backend.
                const matchScore = application.matchScore;
                const hasMatchScore = typeof matchScore === "number" && Number.isFinite(matchScore);
                const matchColor = matchScore >= 75
                  ? "#16a34a"
                  : matchScore >= 50
                  ? "#d97706"
                  : "#dc2626";

                return (
                  <tr key={application._id}>
                    <td><p className="gc-title">{application.studentId?.name || "Student"}</p><p className="gc-meta">{application.studentId?.email}</p></td>
                    <td><p className="gc-title">{application.gigId?.title || "Opportunity"}</p><p className="gc-meta">{application.gigId?.companyName}</p></td>

                    {/* MODULE 2 / FEATURE 2: Display ATS score, matched skills, missing skills, and AI explanation. */}
                    <td style={{ minWidth: 190 }}>
                      {hasMatchScore ? (
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                            <strong style={{ fontSize: 20, color: matchColor }}>
                              {matchScore}%
                            </strong>
                            <span style={{
                              fontSize: 11,
                              fontWeight: 600,
                              color: matchColor,
                              background: `${matchColor}15`,
                              padding: "4px 7px",
                              borderRadius: 5,
                            }}>
                              {matchScore >= 75
                                ? "Strong Match"
                                : matchScore >= 50
                                ? "Moderate Match"
                                : "Low Match"}
                            </span>
                          </div>

                          <div style={{
                            height: 6,
                            width: "100%",
                            maxWidth: 150,
                            background: "#e5e7eb",
                            borderRadius: 10,
                            overflow: "hidden",
                            marginBottom: 8,
                          }}>
                            <div style={{
                              height: "100%",
                              width: `${Math.min(100, Math.max(0, matchScore))}%`,
                              background: matchColor,
                              borderRadius: 10,
                            }} />
                          </div>

                          <p className="gc-meta" style={{ marginBottom: 5 }}>
                            {application.matchedSkills?.length || 0} matched skills
                          </p>

                          <details>
                            <summary style={{
                              cursor: "pointer",
                              fontSize: 12,
                              fontWeight: 600,
                              color: "#4f46e5",
                            }}>
                              View ATS details
                            </summary>

                            <div style={{
                              marginTop: 10,
                              padding: 10,
                              background: "#f8fafc",
                              border: "1px solid #e2e8f0",
                              borderRadius: 8,
                              minWidth: 190,
                            }}>
                              <p style={{
                                fontSize: 12,
                                lineHeight: 1.6,
                                marginBottom: 10,
                                color: "#475569",
                              }}>
                                {application.matchExplanation || "No matching explanation available."}
                              </p>

                              <p style={{
                                fontSize: 12,
                                marginBottom: 7,
                                color: "#15803d",
                                lineHeight: 1.5,
                              }}>
                                <strong>Matched skills:</strong>
                                <br />
                                {application.matchedSkills?.length
                                  ? application.matchedSkills.join(", ")
                                  : "None"}
                              </p>

                              <p style={{
                                fontSize: 12,
                                marginBottom: 7,
                                color: "#dc2626",
                                lineHeight: 1.5,
                              }}>
                                <strong>Missing skills:</strong>
                                <br />
                                {application.missingSkills?.length
                                  ? application.missingSkills.join(", ")
                                  : "None"}
                              </p>

                              {application.matchEvaluatedAt && (
                                <p style={{
                                  fontSize: 10,
                                  color: "#64748b",
                                  marginTop: 8,
                                }}>
                                  Evaluated: {formatDate(application.matchEvaluatedAt)}
                                </p>
                              )}
                            </div>
                          </details>
                        </div>
                      ) : (
                        <span style={{
                          color: "#d97706",
                          fontSize: 12,
                          fontWeight: 600,
                        }}>
                          Not evaluated
                        </span>
                      )}

                      {/* MODULE 2 / FEATURE 2: Add a button to recalculate the ATS score. */}
                      <button
                        type="button"
                        onClick={() => recalculateMatch(application)}
                        disabled={matchBusyId === application._id || busyId === application._id}
                        style={{
                          marginTop: 8,
                          padding: "5px 9px",
                          border: "1px solid #c7d2fe",
                          borderRadius: 6,
                          background: "#eef2ff",
                          color: "#4338ca",
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: matchBusyId === application._id ? "wait" : "pointer",
                        }}
                      >
                        {matchBusyId === application._id
                          ? "Recalculating..."
                          : "Recalculate ATS"}
                      </button>
                    </td>

                    <td className="gc-dim">{formatDate(application.createdAt)}</td>
                    <td>
                      {/* MODULE 2 / FEATURE 1: Changing this value updates the student's Kanban column. */}
                      <select
                        className="application-status-select"
                        value={application.status}
                        disabled={busyId === application._id}
                        onChange={(event) => updateStatus(application, event.target.value)}
                        aria-label={`Status for ${application.studentId?.name || "student"} applying to ${application.gigId?.title || "gig"}`}
                      >
                        {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
