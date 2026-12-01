import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { gigApi } from "./gigApi";
import { Alert, Badge } from "./ui";

const STATUS_TONE = { draft: "slate", open: "green", paused: "amber", closed: "red", filled: "blue" };
const STATUS_LABEL = { draft: "Draft", open: "Open", paused: "Paused", closed: "Closed", filled: "Filled" };

// What an employer can do from each status (mirrors STATUS_TRANSITIONS on the server)
const ACTIONS = {
  draft: [{ to: "open", label: "Publish", primary: true }],
  open: [
    { to: "paused", label: "Pause" },
    { to: "filled", label: "Mark filled" },
    { to: "closed", label: "Close", confirm: "Close this gig? Students will no longer see it." },
  ],
  paused: [{ to: "open", label: "Resume", primary: true }, { to: "closed", label: "Close", confirm: "Close this gig? Students will no longer see it." }],
  closed: [{ to: "open", label: "Reopen", primary: true }],
  filled: [{ to: "open", label: "Reopen" }, { to: "closed", label: "Close" }],
};

function pay(g) {
  if (g.compensationType === "Negotiable" || g.compensationType === "Unpaid") return g.compensationType;
  return `BDT ${Number(g.stipend).toLocaleString("en-US")}${g.paymentPeriod ? ` / ${g.paymentPeriod.toLowerCase()}` : ""}`;
}
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

export default function MyJobPostings() {
  const { state } = useLocation();
  const [gigs, setGigs] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const { gigs: list } = await gigApi.getEmployerGigs();
      setGigs(list);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    gigApi
      .getEmployerGigs()
      .then(({ gigs: list }) => !cancelled && setGigs(list))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  async function changeStatus(gig, action) {
    if (action.confirm && !window.confirm(action.confirm)) return;
    setBusyId(gig._id);
    setError("");
    try {
      await gigApi.updateGigStatus(gig._id, action.to);
      await load();
    } catch (err) {
      setError([err.message, ...err.errors.map((e) => e.message)].join(" "));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="gc-page">
      <div className="gc-page-head">
        <div>
          <h1>My Job Postings</h1>
          <p className="gc-subtitle">Publish drafts, pause hiring, or close a posting.</p>
        </div>
        <Link to="/employer/jobs/new" className="gc-btn gc-btn-primary">Create a Job</Link>
      </div>

      <div className="gc-stack" style={{ marginTop: 24 }}>
        {state?.flash && <Alert tone="success">{state.flash}</Alert>}
        {error && <Alert>{error}</Alert>}
      </div>

      <div className="gc-table-wrap">
        {gigs === null && !error && <p className="gc-loading">Loading your postings…</p>}
        {gigs?.length === 0 && (
          <div className="gc-empty">
            <p style={{ fontWeight: 600 }}>No postings yet</p>
            <p className="gc-dim" style={{ marginTop: 4, fontSize: 14, color: "var(--gc-muted)" }}>Create your first opportunity and let AI polish the description.</p>
            <Link to="/employer/jobs/new" className="gc-btn gc-btn-primary">Create a Job</Link>
          </div>
        )}
        {gigs?.length > 0 && (
          <table className="gc-table">
            <thead>
              <tr>
                <th>Opportunity</th>
                <th>Pay</th>
                <th>Deadline</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {gigs.map((g) => (
                <tr key={g._id}>
                  <td>
                    <p className="gc-title">{g.title}</p>
                    <p className="gc-meta">{[g.jobType, g.workMode, g.location].filter(Boolean).join(" • ")}</p>
                  </td>
                  <td className="gc-dim">{pay(g)}</td>
                  <td className="gc-dim">{fmtDate(g.applicationDeadline)}</td>
                  <td><Badge tone={STATUS_TONE[g.status]}>{STATUS_LABEL[g.status] || g.status}</Badge></td>
                  <td>
                    <div className="gc-row-actions">
                      {(ACTIONS[g.status] || []).map((a) => (
                        <button key={a.to} type="button" disabled={busyId === g._id} onClick={() => changeStatus(g, a)} className={`gc-btn gc-btn-sm ${a.primary ? "gc-btn-primary" : "gc-btn-outline"}`}>
                          {a.label}
                        </button>
                      ))}
                    </div>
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
