import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BriefcaseBusiness, Clock3, RefreshCw, Search } from "lucide-react";
import api from "../../services/api";
import "./applications.css";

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

export function ExploreGigs() {
  const [gigs, setGigs] = useState([]);
  const [appliedIds, setAppliedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const loadGigs = useCallback(async () => {
    setLoading(true);
    try {
      const [gigResponse, applicationResponse] = await Promise.all([
        api.get("/gigs"),
        api.get("/applications"),
      ]);
      setGigs(gigResponse.data.gigs);
      setAppliedIds(new Set(applicationResponse.data.applications.map(({ gigId }) => gigId?._id).filter(Boolean)));
      setError("");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([api.get("/gigs"), api.get("/applications")])
      .then(([gigResponse, applicationResponse]) => {
        if (!active) return;
        setGigs(gigResponse.data.gigs);
        setAppliedIds(new Set(applicationResponse.data.applications.map(({ gigId }) => gigId?._id).filter(Boolean)));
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
  }, [loadGigs]);

  async function apply(gigId) {
    setBusyId(gigId);
    setError("");
    try {
      await api.post("/applications", { gigId });
      setAppliedIds((current) => new Set(current).add(gigId));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="page applications-page">
      <div className="page-heading applications-heading">
        <div>
          <p className="eyebrow">Find your next opportunity</p>
          <h1>Explore gigs</h1>
          <p className="applications-subtitle">Apply to a role and follow its status from your application board.</p>
        </div>
        <Link className="applications-refresh" to="/applications">My applications <ArrowUpRight size={16} /></Link>
      </div>
      {error && <div className="application-alert" role="alert"><span>{error}</span><button type="button" onClick={loadGigs}>Try again</button></div>}
      {loading ? <div className="application-board-message">Loading gigs…</div> : error && gigs.length === 0 ? (
        <div className="application-board-message">Open gigs could not be loaded. Try again above.</div>
      ) : gigs.length === 0 ? (
        <div className="application-empty">
          <span className="application-empty-icon"><Search size={24} /></span>
          <h2>No gigs are open right now</h2>
          <p>Check back soon for new student opportunities.</p>
        </div>
      ) : (
        <div className="explore-gig-list">
          {gigs.map((gig) => (
            <article className="explore-gig-card" key={gig._id}>
              <div>
                <p className="explore-gig-company">{gig.companyName || gig.employerId?.name || "GigCampus employer"}</p>
                <h2>{gig.title}</h2>
                <p className="explore-gig-description">{gig.shortDescription || gig.description}</p>
                <div className="explore-gig-meta">{[gig.jobType, gig.workMode, gig.location].filter(Boolean).join(" · ")}</div>
              </div>
              <button
                type="button"
                className="application-primary-link"
                disabled={appliedIds.has(gig._id) || busyId === gig._id}
                onClick={() => apply(gig._id)}
              >
                {appliedIds.has(gig._id) ? "Applied" : busyId === gig._id ? "Applying…" : "Apply now"}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmployerApplications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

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

  return (
    <div className="gc-page">
      <div className="gc-page-head">
        <div>
          <h1>Applications</h1>
          <p className="gc-subtitle">Review candidates and update their application status.</p>
        </div>
      </div>
      {error && <div className="application-alert" role="alert"><span>{error}</span><button type="button" onClick={loadApplications}>Try again</button></div>}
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
            <thead><tr><th>Candidate</th><th>Opportunity</th><th>Applied</th><th>Status</th></tr></thead>
            <tbody>
              {applications.map((application) => (
                <tr key={application._id}>
                  <td><p className="gc-title">{application.studentId?.name || "Student"}</p><p className="gc-meta">{application.studentId?.email}</p></td>
                  <td><p className="gc-title">{application.gigId?.title || "Opportunity"}</p><p className="gc-meta">{application.gigId?.companyName}</p></td>
                  <td className="gc-dim">{formatDate(application.createdAt)}</td>
                  <td>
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
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
