import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Filter,
  Lock,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import api from "../../services/api";
import {
  CATEGORIES,
  EXPERIENCE_LEVELS,
  JOB_TYPES,
  WORK_MODES,
} from "./lib/jobOptions";
import "./exploreGigs.css";

// ============================================================
// MODULE 2 / FEATURE 4: Explore gigs.
// Paged browsing (server-side), free-text search, filters, sorting and a
// "matches my skills" mode that scores each gig against the student's own
// CV skills, project tech stacks and saved-search interests.
// ============================================================

const PAGE_SIZES = [6, 8, 12, 24];

const SORT_LABELS = {
  newest: "Newest first",
  oldest: "Oldest first",
  match: "Best skill match",
  "stipend-high": "Stipend: high to low",
  "stipend-low": "Stipend: low to high",
  title: "Title (A–Z)",
};

// Every filter that lives in the URL, with the value used when it is absent.
const DEFAULTS = {
  keywords: "",
  sort: "newest",
  page: "1",
  limit: "8",
  jobType: "",
  workMode: "",
  experienceLevel: "",
  category: "",
  skills: "",
  minStipend: "",
  maxStipend: "",
  location: "",
  matchOnly: "false",
  includeApplied: "true",
};

const FILTER_KEYS = ["jobType", "workMode", "experienceLevel", "category", "skills", "minStipend", "maxStipend", "location"];

const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || "Something went wrong. Please try again.";

const formatStipend = (gig) => {
  if (!gig.stipend) return gig.compensationType === "Negotiable" ? "Negotiable" : "Unpaid";
  const amount = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(gig.stipend);
  return `${gig.currency || "BDT"} ${amount}${gig.paymentPeriod ? ` / ${gig.paymentPeriod.toLowerCase()}` : ""}`;
};

const formatDate = (value) => (value
  ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
  : "");

export default function ExploreGigs() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [gigs, setGigs] = useState([]);
  const [meta, setMeta] = useState({ totalResults: 0, page: 1, totalPages: 1 });
  const [skillProfile, setSkillProfile] = useState({ total: 0, sample: [] });
  const [appliedIds, setAppliedIds] = useState(new Set());
  const [filterOptions, setFilterOptions] = useState({ categories: [], locations: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Freemium / M2.2 (student side): Pre-Apply Match Check — Student Pro only.
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState("");
  const [previewError, setPreviewError] = useState(null);

  // The search box is local while typing and only reaches the URL after a pause.
  const urlKeywords = searchParams.get("keywords") || "";
  const [keywordDraft, setKeywordDraft] = useState(urlKeywords);
  const [lastUrlKeywords, setLastUrlKeywords] = useState(urlKeywords);
  const requestRef = useRef(0);

  // "Clear all", the Back button or a bookmarked link can change the URL outside the
  // search box, so mirror that into the draft during render (no effect needed).
  if (urlKeywords !== lastUrlKeywords) {
    setLastUrlKeywords(urlKeywords);
    setKeywordDraft(urlKeywords);
  }

  // Read a filter value from the URL, falling back to its default.
  const value = useCallback(
    (key) => searchParams.get(key) ?? DEFAULTS[key],
    [searchParams]
  );
  const requestedPage = Number.parseInt(value("page"), 10) || 1;
  const limit = Number.parseInt(value("limit"), 10) || 8;
  const showBySkills = value("matchOnly") === "true";
  const includeApplied = value("includeApplied") !== "false";

  // Write filters into the URL. Any change other than the page resets to page 1.
  const updateParams = useCallback((changes, { resetPage = true } = {}) => {
    const next = new URLSearchParams(searchParams);

    for (const [key, nextValue] of Object.entries(changes)) {
      if (nextValue === "" || nextValue === null || nextValue === undefined || nextValue === DEFAULTS[key]) {
        next.delete(key);
      } else {
        next.set(key, String(nextValue));
      }
    }

    if (resetPage) next.delete("page");

    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  // Debounce the keyword box so typing does not fire a request per keystroke.
  useEffect(() => {
    if (keywordDraft === urlKeywords) return undefined;

    const timer = setTimeout(() => updateParams({ keywords: keywordDraft }), 350);
    return () => clearTimeout(timer);
  }, [keywordDraft, urlKeywords, updateParams]);

  // Static-ish options from the open gigs themselves.
  useEffect(() => {
    let active = true;
    api.get("/gigs/filters")
      .then(({ data }) => {
        if (active) setFilterOptions({ categories: data.categories || [], locations: data.locations || [] });
      })
      .catch(() => {
        // The dropdowns fall back to the shared option lists; nothing to report.
      });
    return () => { active = false; };
  }, []);

  // Track which gigs this student already applied to.
  const loadApplied = useCallback(async () => {
    try {
      const { data } = await api.get("/applications");
      setAppliedIds(new Set(data.applications.map(({ gigId }) => gigId?._id).filter(Boolean)));
    } catch {
      // Applying is still possible; the button state just stays optimistic.
    }
  }, []);

  useEffect(() => { loadApplied(); }, [loadApplied]);

  // Load one page of gigs for the current URL state.
  useEffect(() => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;

    const controller = new AbortController();
    setLoading(true);

    const params = {
      page: requestedPage,
      limit,
      sort: value("sort"),
      matchOnly: showBySkills ? "true" : "false",
      includeApplied: includeApplied ? "true" : "false",
    };

    for (const key of ["keywords", ...FILTER_KEYS]) {
      const current = value(key);
      if (current) params[key] = current;
    }

    api.get("/gigs", { params, signal: controller.signal })
      .then(({ data }) => {
        if (requestRef.current !== requestId) return;

        setGigs(data.gigs || []);
        setMeta({
          totalResults: data.totalResults ?? data.count ?? 0,
          page: data.page ?? requestedPage,
          totalPages: data.totalPages ?? 1,
        });
        setSkillProfile(data.skillProfile || { total: 0, sample: [] });
        setNotice(data.message || "");
        setError("");
      })
      .catch((requestError) => {
        if (controller.signal.aborted || requestRef.current !== requestId) return;
        setError(getErrorMessage(requestError));
      })
      .finally(() => {
        if (requestRef.current === requestId) setLoading(false);
      });

    return () => controller.abort();
  }, [requestedPage, limit, showBySkills, includeApplied, value]);

  // Pre-Apply Match Check: what this gig needs and which skills are missing (Student Pro).
  async function checkMatch(gig) {
    setPreviewLoading(gig._id);
    setPreviewError(null);
    setPreview(null);

    try {
      const { data } = await api.get(`/applications/preview/${gig._id}`);
      setPreview({ ...data, gigTitle: gig.title });
    } catch (requestError) {
      const status = requestError.response?.status;
      setPreviewError({
        locked: status === 402,
        message: requestError.response?.data?.message || "The match check could not be loaded.",
      });
    } finally {
      setPreviewLoading("");
    }
  }

  // Submit an application and mark the card as applied.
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

  const activeFilterCount = useMemo(
    () => FILTER_KEYS.filter((key) => value(key) !== DEFAULTS[key]).length,
    [value]
  );

  const clearAll = () => {
    setKeywordDraft("");
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const goToPage = (nextPage) => {
    const next = new URLSearchParams(searchParams);
    if (nextPage <= 1) next.delete("page");
    else next.set("page", String(nextPage));

    setSearchParams(next, { replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // A short window of page numbers around the current page.
  const pageNumbers = useMemo(() => {
    const total = meta.totalPages || 1;
    const current = Math.min(requestedPage, total);
    const windowSize = 5;
    let start = Math.max(1, current - Math.floor(windowSize / 2));
    const end = Math.min(total, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);

    const numbers = [];
    for (let index = start; index <= end; index += 1) numbers.push(index);
    return numbers;
  }, [meta.totalPages, requestedPage]);

  const isPastLastPage = meta.totalResults > 0 && requestedPage > meta.totalPages;
  const firstShown = meta.totalResults === 0 ? 0 : (requestedPage - 1) * limit + 1;
  const lastShown = Math.min(requestedPage * limit, meta.totalResults);

  return (
    <div className="page gigs-page">
      <div className="page-heading gigs-heading">
        <div>
          <p className="eyebrow">Find your next opportunity</p>
          <h1>Explore gigs</h1>
          <p className="gigs-subtitle">
            {loading && meta.totalResults === 0
              ? "Loading open gigs…"
              : `${meta.totalResults} open gig${meta.totalResults === 1 ? "" : "s"} match your search.`}
          </p>
        </div>
        <button
          type="button"
          className={`gigs-filter-toggle${filtersOpen || activeFilterCount > 0 ? " is-active" : ""}`}
          onClick={() => setFiltersOpen((open) => !open)}
          aria-expanded={filtersOpen}
        >
          <SlidersHorizontal size={16} /> Filters
          {activeFilterCount > 0 && <span className="gigs-filter-count">{activeFilterCount}</span>}
        </button>
      </div>

      {/* Search + sorting + skills matching */}
      <div className="gigs-toolbar">
        <label className="gigs-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={keywordDraft}
            onChange={(event) => setKeywordDraft(event.target.value)}
            placeholder="Search role, company, skill or city"
            aria-label="Search gigs"
          />
        </label>

        <label className="gigs-control">
          <span>Sort</span>
          <select
            value={value("sort")}
            onChange={(event) => updateParams({ sort: event.target.value })}
          >
            {Object.entries(SORT_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </label>

        <label className="gigs-control">
          <span>Per page</span>
          <select
            value={String(limit)}
            onChange={(event) => updateParams({ limit: event.target.value })}
          >
            {PAGE_SIZES.map((size) => <option key={size} value={String(size)}>{size}</option>)}
          </select>
        </label>
      </div>

      <div className="gigs-skillbar">
        <button
          type="button"
          className={`gigs-skill-toggle${showBySkills ? " is-on" : ""}`}
          onClick={() => updateParams({ matchOnly: showBySkills ? "false" : "true" })}
          aria-pressed={showBySkills}
        >
          <Sparkles size={15} />
          Only gigs that match my skills
          {skillProfile.total > 0 && <span className="gigs-skill-count">{skillProfile.total}</span>}
        </button>

        <button
          type="button"
          className={`gigs-skill-toggle${includeApplied ? "" : " is-on"}`}
          onClick={() => updateParams({ includeApplied: includeApplied ? "false" : "true" })}
          aria-pressed={!includeApplied}
        >
          <BadgeCheck size={15} />
          {includeApplied ? "Hide gigs I applied to" : "Showing gigs I applied to"}
        </button>

        {skillProfile.total > 0 ? (
          <p className="gigs-skill-hint">
            Matching against {skillProfile.total} skill{skillProfile.total === 1 ? "" : "s"} from your CV
            {skillProfile.sample?.length > 0 && <> · {skillProfile.sample.slice(0, 5).join(", ")}{skillProfile.total > 5 ? "…" : ""}</>}
          </p>
        ) : (
          <p className="gigs-skill-hint is-empty">
            Add skills to your CV to unlock skill matching.
          </p>
        )}
      </div>

      {/* Filters */}
      {filtersOpen && (
        <div className="gigs-filters">
          <div className="gigs-filters-head">
            <strong><Filter size={15} /> Refine results</strong>
            <button type="button" className="gigs-clear" onClick={clearAll}>
              <RotateCcw size={13} /> Clear all
            </button>
          </div>

          <div className="gigs-filter-grid">
            <label className="gigs-field">
              <span>Category</span>
              <select
                value={value("category")}
                onChange={(event) => updateParams({ category: event.target.value })}
              >
                <option value="">Any category</option>
                {(filterOptions.categories.length > 0 ? filterOptions.categories : CATEGORIES)
                  .map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>

            <label className="gigs-field">
              <span>Job type</span>
              <select
                value={value("jobType")}
                onChange={(event) => updateParams({ jobType: event.target.value })}
              >
                <option value="">Any job type</option>
                {JOB_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>

            <label className="gigs-field">
              <span>Work mode</span>
              <select
                value={value("workMode")}
                onChange={(event) => updateParams({ workMode: event.target.value })}
              >
                <option value="">On-site, remote or hybrid</option>
                {WORK_MODES.map((mode) => <option key={mode} value={mode}>{mode}</option>)}
              </select>
            </label>

            <label className="gigs-field">
              <span>Experience level</span>
              <select
                value={value("experienceLevel")}
                onChange={(event) => updateParams({ experienceLevel: event.target.value })}
              >
                <option value="">Any level</option>
                {EXPERIENCE_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
              </select>
            </label>

            <label className="gigs-field">
              <span>Location</span>
              <input
                type="text"
                list="gig-locations"
                value={value("location")}
                onChange={(event) => updateParams({ location: event.target.value })}
                placeholder="e.g. Dhaka or Remote"
              />
              <datalist id="gig-locations">
                {filterOptions.locations.map((location) => <option key={location} value={location} />)}
              </datalist>
            </label>

            <label className="gigs-field">
              <span>Skills (comma separated)</span>
              <input
                type="text"
                value={value("skills")}
                onChange={(event) => updateParams({ skills: event.target.value })}
                placeholder="e.g. React, Figma"
              />
            </label>

            <label className="gigs-field">
              <span>Minimum stipend</span>
              <input
                type="number"
                min="0"
                step="500"
                value={value("minStipend")}
                onChange={(event) => updateParams({ minStipend: event.target.value })}
                placeholder="0"
              />
            </label>

            <label className="gigs-field">
              <span>Maximum stipend</span>
              <input
                type="number"
                min="0"
                step="500"
                value={value("maxStipend")}
                onChange={(event) => updateParams({ maxStipend: event.target.value })}
                placeholder="Any"
              />
            </label>
          </div>
        </div>
      )}

      {error && (
        <div className="gigs-alert" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => updateParams({}, { resetPage: false })}>Try again</button>
        </div>
      )}

      {notice && !error && <div className="gigs-notice" role="status">{notice}</div>}

      {/* Results */}
      {loading && gigs.length === 0 ? (
        <div className="gigs-empty">Loading gigs…</div>
      ) : gigs.length === 0 ? (
        <div className="gigs-empty">
          <span className="gigs-empty-icon"><Search size={24} /></span>
          {isPastLastPage ? (
            <>
              <h2>That page is past the last result</h2>
              <p>There are only {meta.totalPages} page{meta.totalPages === 1 ? "" : "s"} of gigs for these filters.</p>
              <button type="button" className="gigs-reset" onClick={() => goToPage(1)}>Back to page 1</button>
            </>
          ) : (
            <>
              <h2>{showBySkills ? "No gigs match your current skills yet" : "No gigs match these filters"}</h2>
              <p>
                {showBySkills
                  ? "Try turning off the skills filter, or add more skills and projects to your CV."
                  : "Try a different keyword, a wider stipend range, or fewer filters."}
              </p>
              <button type="button" className="gigs-reset" onClick={clearAll}>Reset filters</button>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="gigs-result-count">
            Showing {firstShown}–{lastShown} of {meta.totalResults}
          </div>

          {/* Freemium / M2.2: Pre-Apply Match Check result (Student Pro). */}
          {(preview || previewError) && (
            <div className={`gigs-precheck-panel${previewError?.locked ? " is-locked" : ""}`} role="status">
              <div className="gigs-precheck-head">
                <strong>
                  {previewError?.locked ? <><Lock size={14} /> Match check is Student Pro</> : <><Sparkles size={14} /> Match check: {preview?.gigTitle}</>}
                </strong>
                <button type="button" onClick={() => { setPreview(null); setPreviewError(null); }} aria-label="Close">
                  <X size={14} />
                </button>
              </div>

              {previewError ? (
                <p className="gigs-precheck-text">
                  {previewError.message}
                  {previewError.locked && <> <Link to="/upgrade">Upgrade to Student Pro</Link></>}
                </p>
              ) : (
                <>
                  <p className="gigs-precheck-text">{preview.readiness}</p>
                  <div className="gigs-precheck-skills">
                    {preview.matchedSkills?.length > 0 && (
                      <span className="is-have"><Check size={12} /> You have: {preview.matchedSkills.join(", ")}</span>
                    )}
                    {preview.missingSkills?.length > 0 && (
                      <span className="is-missing">Missing: {preview.missingSkills.join(", ")}</span>
                    )}
                    {preview.requiredSkills?.length === 0 && (
                      <span className="is-have">This gig lists no required skills.</span>
                    )}
                  </div>
                  {!preview.hasCv && (
                    <p className="gigs-precheck-text">
                      You have no CV yet — <Link to="/cv-builder">build one</Link> so employers see your skills.
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          <div className="explore-gig-list">
            {gigs.map((gig) => {
              const applied = appliedIds.has(gig._id);

              return (
                <article className={`explore-gig-card${gig.coverImage ? " has-cover" : ""}`} key={gig._id}>
                  {gig.coverImage && <img className="explore-gig-cover" src={gig.coverImage} alt={`${gig.title} cover`} />}

                  <div className="explore-gig-info">
                    <div className="gigs-card-top">
                      <p className="explore-gig-company">{gig.companyName || gig.employerId?.name || "GigCampus employer"}</p>
                      {typeof gig.matchScore === "number" && gig.matchScore > 0 && (
                        <span className={`gigs-match${gig.matchScore >= 70 ? " is-strong" : ""}`}>
                          <Sparkles size={12} /> {gig.matchScore}% skill match
                        </span>
                      )}
                    </div>

                    <h2>{gig.title}</h2>
                    <p className="explore-gig-description">{gig.shortDescription || gig.description}</p>

                    <div className="explore-gig-meta">
                      {[gig.jobType, gig.workMode].filter(Boolean).join(" · ")}
                      {gig.location && <span className="gigs-meta-location"><MapPin size={12} /> {gig.location}</span>}
                    </div>

                    <div className="gigs-card-foot">
                      <span className="gigs-stipend">{formatStipend(gig)}</span>
                      {gig.applicationDeadline && (
                        <span className="gigs-deadline">Apply by {formatDate(gig.applicationDeadline)}</span>
                      )}
                      {gig.matchedSkills?.length > 0 && (
                        <span className="gigs-skill-hits">
                          You have: {gig.matchedSkills.slice(0, 4).join(", ")}
                          {gig.matchedSkills.length > 4 ? "…" : ""}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="gigs-card-actions">
                    <button
                      type="button"
                      className="gigs-precheck"
                      onClick={() => checkMatch(gig)}
                      disabled={previewLoading === gig._id}
                    >
                      {previewLoading === gig._id
                        ? "Checking…"
                        : <><Sparkles size={13} /> Pre-apply match check</>}
                    </button>

                    <button
                      type="button"
                      className="application-primary-link"
                      disabled={applied || busyId === gig._id}
                      onClick={() => apply(gig._id)}
                    >
                      {applied ? "Applied" : busyId === gig._id ? "Applying…" : "Apply now"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {meta.totalPages > 1 && (
            <nav className="gigs-pager" aria-label="Gig results pages">
              <button
                type="button"
                className="gigs-pager-step"
                onClick={() => goToPage(requestedPage - 1)}
                disabled={requestedPage <= 1}
              >
                <ChevronLeft size={15} /> Previous
              </button>

              <div className="gigs-pager-numbers">
                {pageNumbers[0] > 1 && (
                  <>
                    <button type="button" onClick={() => goToPage(1)} className={requestedPage === 1 ? "is-current" : ""}>1</button>
                    {pageNumbers[0] > 2 && <span className="gigs-pager-gap">…</span>}
                  </>
                )}

                {pageNumbers.map((number) => (
                  <button
                    key={number}
                    type="button"
                    className={number === requestedPage ? "is-current" : ""}
                    aria-current={number === requestedPage ? "page" : undefined}
                    onClick={() => goToPage(number)}
                  >
                    {number}
                  </button>
                ))}

                {pageNumbers[pageNumbers.length - 1] < meta.totalPages && (
                  <>
                    {pageNumbers[pageNumbers.length - 1] < meta.totalPages - 1 && <span className="gigs-pager-gap">…</span>}
                    <button
                      type="button"
                      onClick={() => goToPage(meta.totalPages)}
                      className={requestedPage === meta.totalPages ? "is-current" : ""}
                    >
                      {meta.totalPages}
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                className="gigs-pager-step"
                onClick={() => goToPage(requestedPage + 1)}
                disabled={requestedPage >= meta.totalPages}
              >
                Next <ChevronRight size={15} />
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
