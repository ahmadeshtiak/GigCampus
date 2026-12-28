// MODULE 1 / FEATURE 1 (freemium): Student Pro plan page.
// Shows the free vs paid comparison, runs the (simulated) checkout and allows cancelling.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, Check, CreditCard, Loader2, Lock, ShieldCheck, Sparkles, X } from "lucide-react";
import api from "../../services/api";
import "./subscription.css";

// Freemium: the pricing table for each side of the marketplace.
const STUDENT_ROWS = [
  { key: "builder", label: "Manual CV form builder", free: true },
  { key: "pdf", label: "PDF export", free: "1 basic template", pro: "All 4 templates" },
  { key: "summary", label: "AI Profile Summary (Gemini)" },
  { key: "grammar", label: "LanguageTool grammar & tone check" },
  { key: "refine", label: "Refine with AI for any description" },
  { key: "templates", label: "Premium CV templates" },
  { key: "github", label: "GitHub portfolio sync", free: "2 repositories, manual refresh", pro: "Unlimited repos, auto commit stats, Verified Coder badge" },
  { key: "preapply", label: "Pre-Apply Match Check (missing skills before applying)" },
];

const EMPLOYER_ROWS = [
  { key: "posts", label: "Job postings", free: "2 published gigs / month", pro: "Unlimited postings" },
  { key: "jd", label: "AI JD Enhancer (rough notes → deliverables & budget)" },
  { key: "ats", label: "Applicant match scoring", free: "Keyword tag overlap only", pro: "Full LLM semantic score (%)" },
  { key: "summary", label: "2-sentence candidate match summary" },
  { key: "reeval", label: "1-click applicant re-evaluation" },
];

const ROWS_BY_ROLE = { student: STUDENT_ROWS, employer: EMPLOYER_ROWS };

const COPY_BY_ROLE = {
  student: {
    eyebrow: "Student Pro",
    title: "Plans that grow with your CV",
    subtitle: "Build and export your CV for free. Upgrade when you want AI help with the writing and a portfolio that keeps itself current.",
    upgradeVerb: "Upgrade to Student Pro",
  },
  employer: {
    eyebrow: "SME Pro",
    title: "Hire faster, with real matching",
    subtitle: "Post your first gigs for free. Upgrade to remove the posting limit and see AI match scores for every applicant.",
    upgradeVerb: "Upgrade to SME Pro",
  },
};

const money = (value) => `৳${Number(value || 0).toLocaleString("en-BD")}`;

export default function Subscription({ user, onUserUpdated }) {
  const [state, setState] = useState(null);
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const apply = useCallback((payload) => {
    setState(payload);
    if (payload?.subscription && user) {
      onUserUpdated?.({ ...user, subscription: payload.subscription });
    }
  }, [onUserUpdated, user]);

  const load = useCallback(async () => {
    try {
      const response = await api.get("/subscription");
      apply(response.data);
      setBillingCycle(response.data.subscription?.billingCycle || "monthly");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load your plan.");
    }
  }, [apply]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const upgrade = async () => {
    setBusy("upgrade");
    setError("");
    setStatus("");
    try {
      const response = await api.post("/subscription/upgrade", { billingCycle });
      apply(response.data);
      setStatus(response.data.message || "Student Pro is active.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The upgrade could not be completed.");
    } finally {
      setBusy("");
    }
  };

  const cancel = async () => {
    if (!window.confirm("Cancel your paid plan and go back to the free plan?")) return;
    setBusy("cancel");
    setError("");
    setStatus("");
    try {
      const response = await api.post("/subscription/cancel");
      apply(response.data);
      setStatus(response.data.message || "Your plan was cancelled.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The subscription could not be cancelled.");
    } finally {
      setBusy("");
    }
  };

  const subscription = state?.subscription;
  const isPro = subscription?.plan === "pro";
  // The catalogue is [free, paid]; the paid entry is Student Pro or SME Pro by role.
  const role = subscription?.role || user?.role || "student";
  const paidId = role === "employer" ? "sme_pro" : "pro";
  const freeId = role === "employer" ? "sme_free" : "free";
  const proPlan = state?.plans?.find((plan) => plan.id === paidId) || state?.plans?.find((plan) => plan.role === role && plan.monthlyPrice > 0);
  const freePlan = state?.plans?.find((plan) => plan.id === freeId) || state?.plans?.find((plan) => plan.role === role);
  const price = billingCycle === "annual" ? proPlan?.annualPrice : proPlan?.monthlyPrice;
  const featureRows = ROWS_BY_ROLE[role] || STUDENT_ROWS;
  const copy = COPY_BY_ROLE[role] || COPY_BY_ROLE.student;
  const tierLabel = subscription?.tierName || proPlan?.name || "Pro";

  return (
    <div className="page subscription-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1>{copy.title}</h1>
          <p className="page-subtitle">{copy.subtitle}</p>
        </div>
        <span className={`sub-plan-chip ${isPro ? "pro" : "free"}`}>
          {isPro ? <><BadgeCheck size={14} /> {tierLabel}</> : "Free plan"}
        </span>
      </div>

      {status && <p className="sub-status success"><Check size={14} /> {status}</p>}
      {error && <p className="sub-status error"><X size={14} /> {error}</p>}

      <div className="sub-plans">
        <section className="sub-plan-card">
          <header>
            <h2>{freePlan?.name || "Free"}</h2>
            <p>{freePlan?.tagline}</p>
            <strong>৳0<span> / forever</span></strong>
          </header>
          <ul>
            {featureRows.map((row) => (
              <li key={row.key} className={row.free ? "" : "muted"}>
                {row.free ? <Check size={14} /> : <Lock size={13} />}
                <span>{row.label}{row.free && typeof row.free === "string" ? ` (${row.free})` : ""}</span>
              </li>
            ))}
          </ul>
          {!isPro && <p className="sub-current">Your current plan</p>}
        </section>

        <section className={`sub-plan-card pro ${isPro ? "active" : ""}`}>
          <header>
            <h2>{proPlan?.name || tierLabel} <Sparkles size={15} /></h2>
            <p>{proPlan?.tagline}</p>
            <strong>{money(price)}<span> / {billingCycle === "annual" ? "year" : "month"}</span></strong>
            {billingCycle === "annual" && proPlan && (
              <small>Save {money(proPlan.monthlyPrice * 12 - proPlan.annualPrice)} against monthly billing.</small>
            )}
          </header>

          <div className="sub-cycle" role="group" aria-label="Billing cycle">
            <button
              type="button"
              className={billingCycle === "monthly" ? "active" : ""}
              onClick={() => setBillingCycle("monthly")}
            >
              Monthly
            </button>
            <button
              type="button"
              className={billingCycle === "annual" ? "active" : ""}
              onClick={() => setBillingCycle("annual")}
            >
              Annual
            </button>
          </div>

          <ul>
            {featureRows.map((row) => (
              <li key={row.key}>
                <Check size={14} />
                <span>
                  {row.label}
                  {row.pro ? ` (${row.pro})` : ""}
                </span>
              </li>
            ))}
          </ul>

          {isPro ? (
            <div className="sub-actions">
              <p className="sub-current">
                Active {subscription?.billingCycle} plan
                {subscription?.currentPeriodEnd
                  ? ` · renews ${new Date(subscription.currentPeriodEnd).toLocaleDateString()}`
                  : ""}
                {subscription?.daysLeft ? ` · ${subscription.daysLeft} days left` : ""}
              </p>
              <button className="button secondary" onClick={cancel} disabled={busy === "cancel"}>
                {busy === "cancel" ? <Loader2 size={15} className="spin" /> : null} Cancel {tierLabel}
              </button>
            </div>
          ) : (
            <div className="sub-actions">
              <button className="button primary sub-upgrade" onClick={upgrade} disabled={busy === "upgrade"}>
                {busy === "upgrade" ? <Loader2 size={15} className="spin" /> : <CreditCard size={15} />}
                {copy.upgradeVerb}
              </button>
              <p className="sub-fineprint">
                <ShieldCheck size={13} /> Demo checkout: no card is charged and GigCampus never holds
                student funds. A payment gateway (SSLCommerz / bKash / Stripe) plugs into
                <code> POST /api/subscription/upgrade</code>.
              </p>
            </div>
          )}
        </section>
      </div>

      <section className="sub-usage">
        <h2>What your plan allows</h2>
        {role === "employer" ? (
          <div className="sub-usage-grid">
            <div>
              <strong>{subscription?.limits?.activeGigPostsPerMonth ? `${subscription.limits.activeGigPostsPerMonth} / mo` : "Unlimited"}</strong>
              <span>published gigs</span>
            </div>
            <div>
              <strong>{subscription?.limits?.jdEnhancementsPerDay ?? 0}</strong>
              <span>AI JD enhancements / day</span>
            </div>
            <div>
              <strong>{isPro ? "AI score" : "Keywords"}</strong>
              <span>applicant matching</span>
            </div>
          </div>
        ) : (
          <div className="sub-usage-grid">
            <div>
              <strong>{subscription?.limits?.aiSummariesPerDay ?? 0}</strong>
              <span>AI profile summaries / day</span>
            </div>
            <div>
              <strong>{subscription?.limits?.grammarChecksPerDay ?? 0}</strong>
              <span>grammar &amp; tone checks / day</span>
            </div>
            <div>
              <strong>{isPro ? "Unlimited" : `${subscription?.limits?.githubRepos ?? 2} repos`}</strong>
              <span>GitHub portfolio sync</span>
            </div>
          </div>
        )}
        <p className="sub-fineprint">
          Your plan is stored on your account, so it follows you to any device you sign in from.
          <Link to={role === "employer" ? "/employer/jobs" : "/cv-builder"}>
            {role === "employer" ? " Back to your postings" : " Back to the CV Builder"}
          </Link>.
        </p>
      </section>
    </div>
  );
}
