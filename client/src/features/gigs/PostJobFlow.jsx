import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Lock, Pencil, RefreshCw, Sparkles, X } from "lucide-react";
import { gigApi } from "./gigApi";
import { composeDescription, linesToList, listToLines } from "./lib/description";
import { CATEGORIES, COMPENSATION_TYPES, EXPERIENCE_LEVELS, JOB_TYPES, PAYMENT_PERIODS, WORK_MODES } from "./lib/jobOptions";
import { Alert, Badge, SelectInput, TextArea, TextInput } from "./ui";
import api from "../../services/api";

const STIPEND_LABEL = {
  Monthly: "Monthly stipend (BDT)",
  Hourly: "Hourly rate (BDT)",
  Daily: "Daily rate (BDT)",
  Weekly: "Weekly rate (BDT)",
  "Per Project": "Project fee (BDT)",
  "One-time": "One-time payment (BDT)",
};

const EMPTY_FORM = {
  title: "", companyName: "", jobType: "Internship", workMode: "On-site", location: "",
  compensationType: "Fixed", stipend: "", paymentPeriod: "Monthly",
  applicationDeadline: "", vacancies: "", duration: "", category: "", experienceLevel: "Entry Level", coverImage: "",
};

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function validateStep1(form, notes) {
  const e = {};
  if (form.title.trim().length < 3) e.title = "Enter a job title (at least 3 characters).";
  if (!form.companyName.trim()) e.companyName = "Enter your registered company name.";
  if (form.workMode !== "Remote" && !form.location.trim()) e.location = "Enter a location, e.g. Dhaka, Bangladesh.";
  if (form.compensationType === "Fixed" && (form.stipend === "" || Number(form.stipend) < 0 || Number.isNaN(Number(form.stipend)))) {
    e.stipend = "Enter the amount in BDT.";
  }
  if (!form.applicationDeadline) e.applicationDeadline = "Choose an application deadline.";
  else if (form.applicationDeadline < todayStr()) e.applicationDeadline = "The deadline cannot be in the past.";
  if (form.vacancies !== "" && (!Number.isInteger(Number(form.vacancies)) || Number(form.vacancies) < 1)) {
    e.vacancies = "Enter a whole number of 1 or more.";
  }
  if (notes.roleSummary.trim().length < 10) e.roleSummary = "Describe the role in at least a sentence so AI has something to work with.";
  return e;
}

function SkillInput({ skills, onChange }) {
  const [text, setText] = useState("");

  const add = () => {
    const value = text.trim().replace(/,$/, "");
    setText("");
    if (!value || value.length > 40 || skills.length >= 20) return;
    if (skills.some((s) => s.toLowerCase() === value.toLowerCase())) return;
    onChange([...skills, value]);
  };

  return (
    <div>
      <div className="gc-chips">
        {skills.map((s) => (
          <span key={s} className="gc-chip">
            {s}
            <button type="button" onClick={() => onChange(skills.filter((x) => x !== s))} aria-label={`Remove ${s}`}>
              <X size={12} />
            </button>
          </span>
        ))}
      </div>
      <input
        className="gc-control"
        placeholder="Type a skill and press Enter"
        value={text}
        aria-label="Add a required skill"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          }
        }}
        onBlur={add}
      />
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="gc-sec">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

const List = ({ items }) => (
  <ul>{items.map((i) => <li key={i}>• {i}</li>)}</ul>
);

function EnhancedView({ s }) {
  return (
    <>
      <Section title="Job Overview"><p>{s.jobOverview}</p></Section>
      <Section title="Key Responsibilities"><List items={s.keyResponsibilities} /></Section>
      <Section title="Required Qualifications"><List items={s.requiredQualifications} /></Section>
      <Section title="What You Will Gain"><p>{s.whatYouWillGain}</p></Section>
    </>
  );
}

function EnhancedEditor({ s, onChange }) {
  return (
    <div className="gc-fields">
      <TextArea label="Job Overview" rows={3} value={s.jobOverview} onChange={(e) => onChange({ ...s, jobOverview: e.target.value })} />
      <TextArea label="Key Responsibilities" hint="One per line." rows={4} value={listToLines(s.keyResponsibilities)} onChange={(e) => onChange({ ...s, keyResponsibilities: linesToList(e.target.value) })} />
      <TextArea label="Required Qualifications" hint="One per line." rows={4} value={listToLines(s.requiredQualifications)} onChange={(e) => onChange({ ...s, requiredQualifications: linesToList(e.target.value) })} />
      <TextArea label="What You Will Gain" rows={2} value={s.whatYouWillGain} onChange={(e) => onChange({ ...s, whatYouWillGain: e.target.value })} />
    </div>
  );
}

// Freemium / M1.3: without SME Pro the employer writes plain text themselves; the
// AI JD Enhancer (rough notes -> structured deliverables and budget) is the paid extra.
function plainSections(notes, form) {
  const summary = notes.roleSummary
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  return {
    jobOverview: summary.join(" ") || `${form.title} at ${form.companyName}.`,
    keyResponsibilities: notes.skills.length
      ? notes.skills.map((skill) => `Work with ${skill} on the assigned deliverables.`)
      : ["Deliver the agreed scope of work."],
    requiredQualifications: notes.skills.length
      ? notes.skills.map((skill) => `Working knowledge of ${skill}.`)
      : ["Willingness to learn on the job."],
    whatYouWillGain: notes.additionalInstructions.trim() || "Hands-on experience with a real project.",
    shortDescription: (summary[0] || form.title).slice(0, 200),
  };
}

export default function PostJobFlow() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);

  // Freemium / M1.3: 2 published gigs per month on the free plan, unlimited on SME Pro.
  const [usage, setUsage] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [notes, setNotes] = useState({ roleSummary: "", skills: [], additionalInstructions: "" });
  const [errors, setErrors] = useState({});

  const [enh, setEnh] = useState({ status: "idle", error: "" }); // idle | loading | ready | error
  const [sections, setSections] = useState(null);
  const [editing, setEditing] = useState(false);
  const [accepted, setAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(null); // "open" | "draft" | null
  const [submitError, setSubmitError] = useState(null);

  const runId = useRef(0);
  const ranKey = useRef("");
  const coverImageInput = useRef(null);

  useEffect(() => {
    let active = true;
    api.get("/gigs/employer/usage")
      .then(({ data }) => { if (active) setUsage(data); })
      .catch(() => { /* the page still works; the server enforces the quota on publish */ });
    return () => { active = false; };
  }, []);

  const smePro = Boolean(usage?.features?.aiJdEnhancer);
  const quota = usage?.quota || null;

  const set = (name) => (e) => {
    setForm((f) => ({ ...f, [name]: e.target.value }));
    if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined }));
  };

  const step1Key = () => {
    const { coverImage: _coverImage, ...details } = form;
    return JSON.stringify([details, notes.roleSummary.trim()]);
  };

  const setCoverImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 400 * 1024) {
      setErrors((current) => ({ ...current, coverImage: "Choose a JPEG, PNG, or WebP image smaller than 400 KB." }));
      event.target.value = "";
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((current) => ({ ...current, coverImage: String(reader.result) }));
      setErrors((current) => ({ ...current, coverImage: undefined }));
    };
    reader.onerror = () => setErrors((current) => ({ ...current, coverImage: "The selected image could not be read." }));
    reader.readAsDataURL(file);
  };

  const enhancePayload = () => ({
    title: form.title.trim(),
    companyName: form.companyName.trim() || undefined,
    jobType: form.jobType || undefined,
    workMode: form.workMode || undefined,
    experienceLevel: form.experienceLevel || undefined,
    category: form.category || undefined,
    compensationType: form.compensationType || undefined,
    duration: form.duration.trim() || undefined,
    roleSummary: notes.roleSummary.trim(),
    skills: notes.skills,
    additionalInstructions: notes.additionalInstructions.trim(),
  });

  async function runEnhance() {
    const id = ++runId.current;
    ranKey.current = step1Key();
    setAccepted(false);
    setEditing(false);

    // Free plan: no AI call at all, the notes become the plain-text description.
    if (!smePro) {
      setSections(plainSections(notes, form));
      setEnh({ status: "ready", error: "" });
      return;
    }

    setEnh({ status: "loading", error: "" });
    try {
      const { enhancement } = await gigApi.enhanceDescription(enhancePayload());
      if (id !== runId.current) return; // a newer request superseded this one
      setSections(enhancement);
      setEnh({ status: "ready", error: "" });
    } catch (err) {
      if (id !== runId.current) return;
      setEnh({ status: "error", error: err.message });
    }
  }

  function continueToEnhancer() {
    const found = validateStep1(form, notes);
    setErrors(found);
    if (Object.keys(found).length) return;
    setStep(2);
    window.scrollTo({ top: 0 });
    if (step1Key() !== ranKey.current) runEnhance(); // only call the AI when the details changed
  }

  async function submit(status) {
    setSubmitError(null);
    if (status === "open" && notes.skills.length === 0) {
      setSubmitError({ message: "Add at least one required skill before publishing.", errors: [] });
      return;
    }
    const fixed = form.compensationType === "Fixed";
    const body = {
      title: form.title.trim(),
      companyName: form.companyName.trim(),
      description: composeDescription(sections),
      shortDescription: sections.shortDescription,
      ...(form.coverImage ? { coverImage: form.coverImage } : {}),
      skills: notes.skills,
      category: form.category || undefined,
      jobType: form.jobType,
      workMode: form.workMode,
      experienceLevel: form.experienceLevel,
      compensationType: form.compensationType,
      currency: "BDT",
      ...(fixed ? { stipend: Number(form.stipend), paymentPeriod: form.paymentPeriod } : {}),
      location: form.location.trim() || undefined,
      duration: form.duration.trim() || undefined,
      vacancies: form.vacancies ? Number(form.vacancies) : undefined,
      // Deadline = end of the chosen day in Bangladesh time (UTC+6)
      applicationDeadline: new Date(`${form.applicationDeadline}T23:59:59+06:00`).toISOString(),
      status,
    };
    setSubmitting(status);
    try {
      await gigApi.createGig(body);
      navigate("/employer/jobs", {
        state: { flash: status === "open" ? "Gig published. Students can now find it." : "Draft saved. You can publish it from My Job Postings." },
      });
    } catch (err) {
      setSubmitError({ message: err.message, errors: err.errors });
    } finally {
      setSubmitting(null);
    }
  }

  const fixed = form.compensationType === "Fixed";

  // ---------------------------------------------------------------- Step 1
  if (step === 1) {
    return (
      <div className="gc-page">
        <h1>Create a New Opportunity</h1>
        <p className="gc-subtitle">Share the essentials first. You can refine the description with AI in the next step.</p>

        <div className="gc-card">
          <h2>Basic Information</h2>
          <p className="gc-card-sub">Tell students what this opportunity is about.</p>

          <div className="gc-grid">
            <TextInput className="gc-col-3" label="Job title" placeholder="e.g. Frontend Developer Intern" value={form.title} onChange={set("title")} error={errors.title} maxLength={120} />
            <TextInput className="gc-col-3" label="Company name" placeholder="Enter your registered company name" value={form.companyName} onChange={set("companyName")} error={errors.companyName} maxLength={120} />

            <SelectInput className="gc-col-2" label="Opportunity type" options={JOB_TYPES} value={form.jobType} onChange={set("jobType")} />
            <SelectInput className="gc-col-2" label="Work arrangement" options={WORK_MODES} value={form.workMode} onChange={set("workMode")} />
            <TextInput className="gc-col-2" label="Location" placeholder="Dhaka, Bangladesh" value={form.location} onChange={set("location")} error={errors.location} hint={form.workMode === "Remote" ? "Optional for remote roles." : undefined} maxLength={120} />

            <SelectInput className="gc-col-2" label="Compensation" options={COMPENSATION_TYPES} value={form.compensationType} onChange={set("compensationType")} />
            <TextInput className="gc-col-2" label={fixed ? STIPEND_LABEL[form.paymentPeriod] : "Stipend (BDT)"} type="number" min="0" inputMode="numeric" placeholder={fixed ? "e.g. 10000" : "Not applicable"} value={fixed ? form.stipend : ""} onChange={set("stipend")} error={errors.stipend} disabled={!fixed} />
            <SelectInput className="gc-col-2" label="Payment period" options={PAYMENT_PERIODS} value={form.paymentPeriod} onChange={set("paymentPeriod")} disabled={!fixed} />

            <TextInput className="gc-col-2" label="Application deadline" type="date" min={todayStr()} value={form.applicationDeadline} onChange={set("applicationDeadline")} error={errors.applicationDeadline} />
            <TextInput className="gc-col-2" label="Number of openings" type="number" min="1" placeholder="e.g. 2" value={form.vacancies} onChange={set("vacancies")} error={errors.vacancies} />
            <TextInput className="gc-col-2" label="Duration" placeholder="e.g. 3 months" value={form.duration} onChange={set("duration")} maxLength={60} />

            <SelectInput className="gc-col-3" label="Category" placeholder="Select a category" options={CATEGORIES} value={form.category} onChange={set("category")} />
            <SelectInput className="gc-col-3" label="Experience level" options={EXPERIENCE_LEVELS} value={form.experienceLevel} onChange={set("experienceLevel")} />

            <div className="gc-col-6 gc-upload-field">
              <span className="gc-label">Gig cover image (optional)</span>
              {form.coverImage && <img src={form.coverImage} alt="Gig cover preview" />}
              <input ref={coverImageInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={setCoverImage} />
              <span className="gc-hint">JPEG, PNG, or WebP · 400 KB max</span>
              {errors.coverImage && <span className="gc-error">{errors.coverImage}</span>}
              {form.coverImage && <button type="button" className="gc-link" onClick={() => {
                setForm((current) => ({ ...current, coverImage: "" }));
                if (coverImageInput.current) coverImageInput.current.value = "";
              }}>Remove image</button>}
            </div>

            <TextArea
              className="gc-col-6"
              label="Job description / rough requirements"
              rows={5}
              placeholder="Describe the role, responsibilities, and skills you are looking for..."
              value={notes.roleSummary}
              maxLength={3000}
              error={errors.roleSummary}
              onChange={(e) => {
                setNotes((n) => ({ ...n, roleSummary: e.target.value }));
                if (errors.roleSummary) setErrors((x) => ({ ...x, roleSummary: undefined }));
              }}
            />
          </div>

          {/* Freemium / M1.3: how many gigs this plan may still publish this month. */}
          {quota && !quota.unlimited && (
            <div className={`gc-quota${quota.canPost ? "" : " is-full"}`}>
              <strong>{quota.remaining} of {quota.limit} free gig posts left this month</strong>
              <span>
                {quota.canPost
                  ? "Drafts do not count. SME Pro removes the limit."
                  : "You have used this month's free postings. Upgrade to publish now."}
              </span>
              <Link to="/upgrade">Upgrade to SME Pro</Link>
            </div>
          )}

          {smePro ? (
            <div className="gc-note">
              <Sparkles size={18} aria-hidden="true" />
              <div>
                <p className="gc-note-title">AI Writing Assistant</p>
                <p className="gc-note-text">Your rough notes will be transformed into a structured professional job description.</p>
              </div>
            </div>
          ) : (
            <div className="gc-note gc-note-locked">
              <Lock size={18} aria-hidden="true" />
              <div>
                <p className="gc-note-title">AI JD Enhancer is an SME Pro feature</p>
                <p className="gc-note-text">
                  Free accounts post plain text. SME Pro turns these rough notes into structured deliverables and a suggested budget.
                </p>
                <Link className="gc-note-upgrade" to="/upgrade"><Sparkles size={13} /> Upgrade to SME Pro</Link>
              </div>
            </div>
          )}

          <div className="gc-actions gc-actions-end">
            <button type="button" className="gc-btn gc-btn-primary" onClick={continueToEnhancer}>{smePro ? "Continue to AI Enhancer" : "Continue to review"}</button>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- Step 2
  const loading = enh.status === "loading";
  const bannerText = smePro
    ? (loading ? "Enhancing your description…" : enh.status === "error" ? "The AI assistant hit a problem" : "AI assistant is ready")
    : "Plain-text description (free plan)";

  return (
    <div className="gc-page">
      <h1>{smePro ? "AI Job Description Enhancer" : "Review your job description"}</h1>
      <p className="gc-subtitle">
        {smePro
          ? "Improve clarity and structure while keeping your original requirements in control."
          : "Your notes are used word-for-word. SME Pro rewrites them into structured deliverables and a suggested budget."}
      </p>

      <div className="gc-banner" role="status" aria-live="polite">
        <strong>
          {smePro ? <Sparkles size={15} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
          {bannerText}
        </strong>
        <span>
          {smePro
            ? "Review the enhanced draft before accepting or publishing."
            : <>Upgrade to SME Pro for the AI JD Enhancer. <Link className="gc-banner-link" to="/upgrade">See plans</Link></>}
        </span>
      </div>

      <div className="gc-two">
        {/* Original */}
        <section className="gc-panel" aria-label="Your original notes">
          <div className="gc-panel-head">
            <h2>Your Original Notes</h2>
            <Badge>ORIGINAL</Badge>
          </div>
          <div className="gc-fields">
            <TextArea label="Role summary" rows={4} value={notes.roleSummary} maxLength={3000} onChange={(e) => setNotes((n) => ({ ...n, roleSummary: e.target.value }))} />
            <div>
              <label className="gc-label">Required skills</label>
              <SkillInput skills={notes.skills} onChange={(skills) => setNotes((n) => ({ ...n, skills }))} />
              <p className="gc-hint">Skills are saved exactly as you enter them. AI never changes them.</p>
            </div>
            <TextArea label="Additional instructions" rows={4} placeholder="e.g. Keep the role suitable for entry-level applicants." value={notes.additionalInstructions} maxLength={500} onChange={(e) => setNotes((n) => ({ ...n, additionalInstructions: e.target.value }))} />
          </div>
          <div>
            <button type="button" className="gc-link" onClick={() => setStep(1)}>← Edit basic information</button>
          </div>
        </section>

        {/* Enhanced */}
        <section className="gc-panel gc-panel-enhanced" aria-label="AI-enhanced job description">
          <div className="gc-panel-head">
            <h2>AI-Enhanced Job Description</h2>
            <Badge tone="green"><Sparkles size={11} aria-hidden="true" />ENHANCED</Badge>
          </div>

          <div className="gc-panel-body">
            {loading && (
              <div className="gc-skel" aria-hidden="true">
                {[90, 70, 85, 60, 80, 50].map((w, i) => <div key={i} style={{ width: `${w}%` }} />)}
              </div>
            )}
            {enh.status === "error" && <Alert title="Couldn’t enhance the description">{enh.error}</Alert>}
            {enh.status === "ready" && sections && (editing ? <EnhancedEditor s={sections} onChange={setSections} /> : <EnhancedView s={sections} />)}
          </div>

          <div className="gc-actions gc-panel-foot">
            <button type="button" className="gc-btn gc-btn-muted" onClick={runEnhance} disabled={loading}>
              <RefreshCw size={14} className={loading ? "gc-spin" : ""} aria-hidden="true" />
              {enh.status === "error" ? "Try again" : "Regenerate"}
            </button>
            {enh.status === "ready" && (
              <>
                <button type="button" className="gc-btn gc-btn-outline" onClick={() => { setEditing((v) => !v); setAccepted(false); }}>
                  <Pencil size={14} aria-hidden="true" />
                  {editing ? "Done editing" : "Edit"}
                </button>
                <button type="button" className="gc-btn gc-btn-primary" onClick={() => { setEditing(false); setAccepted(true); }} disabled={accepted}>
                  {accepted ? <><Check size={14} aria-hidden="true" />Accepted</> : "Accept Changes"}
                </button>
              </>
            )}
          </div>
        </section>
      </div>

      {accepted && (
        <div className="gc-publish">
          <p className="gc-strong">Ready to post “{form.title.trim()}”?</p>
          <p className="gc-sm">Publishing makes this gig visible to students. Save a draft to finish it later; drafts are not visible to anyone.</p>
          {submitError && (
            <div style={{ marginTop: 16 }}>
              <Alert title={submitError.message}>
                {submitError.errors?.length > 0 && (
                  <ul>{submitError.errors.map((e) => <li key={`${e.field}-${e.message}`}>{e.message}</li>)}</ul>
                )}
              </Alert>
            </div>
          )}
          <div className="gc-actions gc-actions-end">
            <button type="button" className="gc-btn gc-btn-outline" onClick={() => submit("draft")} disabled={!!submitting}>
              {submitting === "draft" ? "Saving…" : "Save as draft"}
            </button>
            <button type="button" className="gc-btn gc-btn-primary" onClick={() => submit("open")} disabled={!!submitting}>
              {submitting === "open" ? "Publishing…" : "Publish gig"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
