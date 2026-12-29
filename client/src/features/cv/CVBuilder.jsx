// 23101106-CV Builder — MODULE 1 / FEATURE 1 (freemium): Dynamic CV Builder.
// This is the whole screen a student fills in (education, skills, projects, custom sections)
// and the only place the "Check with AI" (LanguageTool grammar) buttons are wired up.
//
// Free tier   : the manual form builder + one basic template + PDF export.
// Student Pro : AI profile summary (Gemini), "Check with AI" (LanguageTool grammar & tone),
//               "Refine with AI" (Gemini rewrite of the summary / project / section text),
//               and the premium CV templates.
//
// 23101106-CV Builder: the state below (cv, skillInput, status, panel) is the single source of
// truth for the form. `panel` holds whatever the AI / grammar panel is showing right now.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useReactToPrint } from "react-to-print";
import {
  Check,
  Download,
  Lock,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import api from "../../services/api";
import CvPreview from "./CvPreview";
import AiWritingPanel from "./AiWritingPanel";
import {
  CV_TEMPLATES,
  DEFAULT_TEMPLATE,
  effectiveTemplate,
  isProUser,
  isTemplateLocked,
} from "./cvTemplates";
import "./cv-pro.css";

const emptyEducation = {
  institution: "",
  degree: "",
  major: "",
  cgpa: "",
  startYear: "",
  endYear: "",
};

const emptyProject = {
  title: "",
  description: "",
  techStack: [],
  liveLink: "",
};

const emptyCV = {
  personalInfo: {
    fullName: "",
    email: "",
    phone: "",
    location: "",
    summary: "",
    website: "",
    linkedin: "",
    github: "",
    photo: "",
  },
  education: [emptyEducation],
  skills: [],
  projects: [emptyProject],
  customSections: [],
  template: DEFAULT_TEMPLATE,
  summaryMeta: { source: "manual" },
};

const TONE_OPTIONS = [
  { id: "professional", label: "Professional" },
  { id: "confident", label: "Confident" },
  { id: "concise", label: "Concise" },
  { id: "friendly", label: "Friendly" },
];

// A locked Pro button: it explains the paywall instead of failing silently.
function ProButton({ pro, onBlocked, onClick, children, className = "button ai" }) {
  return (
    <button
      type="button"
      className={`${className} ${pro ? "" : "locked"}`}
      aria-disabled={!pro}
      title={pro ? undefined : "Student Pro feature"}
      onClick={pro ? onClick : onBlocked}
    >
      {pro ? children : (<><Lock size={13} /> {children}</>)}
    </button>
  );
}

export default function CVBuilder({ user, onUserUpdated }) {
  const [cv, setCV] = useState(structuredClone(emptyCV));
  const [userId, setUserId] = useState("");
  const [skillInput, setSkillInput] = useState("");
  const [status, setStatus] = useState("");
  const [customSectionTitle, setCustomSectionTitle] = useState("");
  const [panel, setPanel] = useState(null);
  const [targetRole, setTargetRole] = useState("");
  const [tone, setTone] = useState("professional");
  const [pro, setPro] = useState(() => isProUser(user));
  // MODULE 3 / FEATURE 6: the student's public Trust Score, printed on the CV.
  const [trust, setTrust] = useState(null);
  const previewRef = useRef(null);

  // ---- Load the saved CV + the caller's plan (freemium gating) ----------------------------
  useEffect(() => {
    const initialize = async () => {
      if (!user?.id) {
        setStatus("Please log in to load your CV.");
        return;
      }
      setUserId(user.id);

      try {
        const [cvResponse, subscriptionResponse, reviewsResponse] = await Promise.all([
          api.get(`/cv/${user.id}`),
          api.get("/subscription").catch(() => null),
          api.get("/project-reviews/me").catch(() => null),
        ]);

        if (reviewsResponse?.data?.trust) setTrust(reviewsResponse.data.trust);

        if (subscriptionResponse?.data?.subscription) {
          const nextUser = { ...user, subscription: subscriptionResponse.data.subscription };
          setPro(subscriptionResponse.data.subscription.plan === "pro");
          onUserUpdated?.(nextUser);
        }

        if (cvResponse.data) {
          setCV({
            personalInfo: { ...emptyCV.personalInfo, ...cvResponse.data.personalInfo },
            education: cvResponse.data.education?.length
              ? cvResponse.data.education
              : [structuredClone(emptyEducation)],
            skills: cvResponse.data.skills || [],
            projects: cvResponse.data.projects?.length
              ? cvResponse.data.projects
              : [structuredClone(emptyProject)],
            customSections: cvResponse.data.customSections || [],
            template: cvResponse.data.template || DEFAULT_TEMPLATE,
            summaryMeta: cvResponse.data.summaryMeta || { source: "manual" },
          });
          setTargetRole(cvResponse.data.summaryMeta?.targetRole || "");
        }
      } catch (error) {
        console.error("CV loading failed:", error);
        setStatus("Could not load your CV.");
      }
    };

    initialize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Keep the locks in sync when the plan changes elsewhere (e.g. the /upgrade page).
  useEffect(() => {
    setPro(isProUser(user));
  }, [user]);

  const template = useMemo(() => effectiveTemplate(cv.template, pro), [cv.template, pro]);
  const lockedTemplate = isTemplateLocked(cv.template, pro);

  // ---- Form helpers ----------------------------------------------------------------------
  const setPersonalInfo = (field, value) => setCV((current) => ({
    ...current,
    personalInfo: { ...current.personalInfo, [field]: value },
  }));

  const setEducation = (index, field, value) => setCV((current) => ({
    ...current,
    education: current.education.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item)),
  }));

  const setProject = (index, field, value) => setCV((current) => ({
    ...current,
    projects: current.projects.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item)),
  }));

  const handleAddSkill = () => {
    const skill = skillInput.trim();
    if (!skill) return;
    setCV((current) => ({
      ...current,
      skills: current.skills.includes(skill) ? current.skills : [...current.skills, skill],
    }));
    setSkillInput("");
  };

  const handleSkillKey = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleAddSkill();
    }
  };

  const handlePhotoUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 650 * 1024) {
      setStatus("Choose a JPEG, PNG, or WebP photo smaller than 650 KB.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPersonalInfo("photo", String(reader.result));
    reader.onerror = () => setStatus("The selected photo could not be read.");
    reader.readAsDataURL(file);
  };

  const addCustomSection = () => {
    const title = customSectionTitle.trim();
    if (!title) return;
    setCV((current) => ({ ...current, customSections: [...current.customSections, { title, content: "" }] }));
    setCustomSectionTitle("");
  };

  // ---- Reading / writing the text a UI action targets ------------------------------------
  const readTarget = (target) => {
    if (target.kind === "summary") return cv.personalInfo.summary;
    if (target.kind === "project") return cv.projects[target.index]?.description || "";
    if (target.kind === "section") return cv.customSections[target.index]?.content || "";
    return "";
  };

  const writeTarget = (target, value) => {
    if (target.kind === "summary") {
      setPersonalInfo("summary", value);
      return;
    }
    if (target.kind === "project") {
      setProject(target.index, "description", value);
      return;
    }
    if (target.kind === "section") {
      setCV((current) => ({
        ...current,
        customSections: current.customSections.map((section, index) =>
          index === target.index ? { ...section, content: value } : section
        ),
      }));
    }
  };

  const requirePro = () => {
    setStatus("Student Pro only — upgrade to unlock.");
  };

  // ---- Student Pro: generate an AI profile summary ---------------------------------------
  const generateSummary = async () => {
    setPanel({ kind: "summary", label: "Professional Summary", loading: true, target: { kind: "summary" } });
    try {
      const response = await api.post("/cv/summary", { targetRole, tone, cv });
      setPanel({
        kind: "summary",
        label: "Professional Summary",
        loading: false,
        target: { kind: "summary" },
        result: response.data,
      });
    } catch (error) {
      setPanel({
        kind: "summary",
        label: "Professional Summary",
        loading: false,
        error: error.response?.data?.message || "The AI summary could not be generated.",
      });
    }
  };

  // 23101106-CV Builder — "Check with AI". Sends the text of ONE field to POST /api/cv/grammar-check.
  // The server then calls LanguageTool and returns { matches, correctedText, tone, issues }.
  // To add a new AI action, copy this function and point it at a new endpoint.
  // ---- Student Pro: "Check with AI" (LanguageTool grammar & tone) -------------------------
  const checkWithAi = async (target) => {
    const text = readTarget(target);
    if (!text.trim()) {
      setStatus("Add some text before checking.");
      return;
    }
    setPanel({ kind: "check", label: target.label, loading: true, target });
    try {
      const response = await api.post("/cv/grammar-check", { text });
      setPanel({ kind: "check", label: target.label, loading: false, target, result: response.data });
    } catch (error) {
      setPanel({
        kind: "check",
        label: target.label,
        loading: false,
        target,
        error: error.response?.data?.message || "Grammar service is unavailable.",
      });
    }
  };

  // ---- Student Pro: "Refine with AI" (Gemini rewrite) ------------------------------------
  const refineWithAi = async (target) => {
    const text = readTarget(target);
    if (!text.trim()) {
      setStatus("Add some text before refining it with AI.");
      return;
    }
    setPanel({ kind: "refine", label: target.label, loading: true, target });
    try {
      const response = await api.post("/cv/refine", {
        field: target.field,
        text,
        tone,
        context: {
          projectTitle: target.kind === "project" ? cv.projects[target.index]?.title : undefined,
          targetRole,
          skills: cv.skills,
        },
      });
      setPanel({ kind: "refine", label: target.label, loading: false, target, result: response.data });
    } catch (error) {
      setPanel({
        kind: "refine",
        label: target.label,
        loading: false,
        target,
        error: error.response?.data?.message || "The AI rewrite could not be generated.",
      });
    }
  };

  const acceptPanelText = (value) => {
    if (!panel?.target) return;
    writeTarget(panel.target, value);
    if (panel.kind === "summary") {
      setCV((current) => ({
        ...current,
        summaryMeta: { source: "ai", provider: panel.result?.provider || "", targetRole },
      }));
    }
    setPanel(null);
    setStatus("AI text applied");
  };

  // Applies one LanguageTool replacement to the text that was checked.
  const applyMatch = (match, replacement) => {
    if (!panel?.target || !replacement) return;
    const current = readTarget(panel.target);
    writeTarget(panel.target, current.slice(0, match.offset) + replacement + current.slice(match.offset + match.length));
  };

  const regeneratePanel = () => {
    if (!panel?.target) return;
    if (panel.kind === "check") checkWithAi(panel.target);
    else if (panel.kind === "refine") refineWithAi(panel.target);
    else generateSummary();
  };

  // 23101106-CV Builder — SAVE. Sends the whole form to POST /api/cv, which is the only place
  // the CV is written into MongoDB (model: server/models/CV.js).
  // ---- Persistence -----------------------------------------------------------------------
  const saveCV = async () => {
    if (!userId) {
      setStatus("Please log in to save your CV.");
      return;
    }
    try {
      await api.post("/cv", { userId, ...cv, template: cv.template });
      setStatus("Saved to MongoDB");
    } catch (error) {
      setStatus(error.response?.data?.message || "Could not save the CV.");
    }
  };

  const reactToPrint = useReactToPrint({
    contentRef: previewRef,
    documentTitle: `${cv.personalInfo.fullName || "GigCampus"}-CV`,
  });

  return (
    <div className="page cv-page">
      <div className="page-heading cv-heading">
        <div>
          <p className="eyebrow">Profile workspace</p>
          <h1>CV Builder</h1>
        </div>
        <div className="heading-actions">
          {pro ? (
            <span className="cv-plan-badge pro">Student Pro</span>
          ) : (
            <Link className="cv-plan-badge free" to="/upgrade">Free plan · Upgrade</Link>
          )}
          {status && (
            <span className={`status ${status.includes("Saved") || status.includes("applied") ? "success" : ""}`}>
              {(status.includes("Saved") || status.includes("applied")) && <Check size={14} />}
              {status}
            </span>
          )}
          <button className="button secondary" onClick={saveCV}>
            <Save size={16} /> Save
          </button>
          <button className="button primary" onClick={reactToPrint}>
            <Download size={16} /> Download PDF
          </button>
        </div>
      </div>

      <div className="cv-workspace">
        <section className="editor-panel">
          <details open>
            <summary>CV template</summary>
            <div className="cv-template-grid">
              {CV_TEMPLATES.map((item) => {
                const locked = item.premium && !pro;
                const selected = cv.template === item.id;
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={`cv-template-card ${selected ? "selected" : ""} ${locked ? "locked" : ""}`}
                    onClick={() => {
                      if (locked) {
                        requirePro();
                        return;
                      }
                      setCV((current) => ({ ...current, template: item.id }));
                    }}
                  >
                    <span className={`cv-template-swatch swatch-${item.id}`} aria-hidden="true">
                      <i /><i /><i />
                    </span>
                    <span className="cv-template-name">
                      {item.name} {locked && <Lock size={11} />}
                      {item.premium && <em>Pro</em>}
                    </span>
                    <small>{item.description}</small>
                  </button>
                );
              })}
            </div>
            {lockedTemplate && (
              <p className="cv-locked-note">
                Your saved CV uses a Student Pro template, so the preview and PDF use the free
                Classic style. <Link to="/upgrade">Upgrade to keep it</Link>.
              </p>
            )}
          </details>

          <AiWritingPanel
            panel={panel}
            onAcceptText={acceptPanelText}
            onApplyMatch={applyMatch}
            onClose={() => setPanel(null)}
            onRegenerate={regeneratePanel}
          />

          <details open>
            <summary>Personal Information</summary>
            <div className="form-grid">
              <label>Full name
                <input value={cv.personalInfo.fullName} onChange={(e) => setPersonalInfo("fullName", e.target.value)} placeholder="Eshtiak Ahmad" />
              </label>
              <label className="full-width">Profile picture (optional)
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoUpload} />
                <small className="cv-photo-hint">JPEG, PNG, or WebP · 650 KB max</small>
              </label>
              {cv.personalInfo.photo && <button type="button" className="cv-remove-photo full-width" onClick={() => setPersonalInfo("photo", "")}>Remove profile picture</button>}
              <label>Email
                <input type="email" value={cv.personalInfo.email} onChange={(e) => setPersonalInfo("email", e.target.value)} placeholder="name@email.com" />
              </label>
              <label>Phone
                <input value={cv.personalInfo.phone} onChange={(e) => setPersonalInfo("phone", e.target.value)} placeholder="+880" />
              </label>
              <label>Location
                <input value={cv.personalInfo.location} onChange={(e) => setPersonalInfo("location", e.target.value)} placeholder="Dhaka, Bangladesh" />
              </label>
              <label>Website
                <input value={cv.personalInfo.website} onChange={(e) => setPersonalInfo("website", e.target.value)} placeholder="https://" />
              </label>
              <label>LinkedIn
                <input value={cv.personalInfo.linkedin} onChange={(e) => setPersonalInfo("linkedin", e.target.value)} placeholder="linkedin.com/in/..." />
              </label>
              <label>GitHub
                <input value={cv.personalInfo.github} onChange={(e) => setPersonalInfo("github", e.target.value)} placeholder="github.com/..." />
              </label>
              <label className="full-width">Professional Summary
                <textarea value={cv.personalInfo.summary} onChange={(e) => setPersonalInfo("summary", e.target.value)} placeholder="Write a concise summary of your strengths..." />
                {cv.summaryMeta?.source === "ai" && (
                  <small className="cv-photo-hint">
                    Drafted with AI{cv.summaryMeta.provider ? ` (${cv.summaryMeta.provider})` : ""} — edit anything that is not true.
                  </small>
                )}
              </label>

              {/* 23101106-CV Builder: the AI toolbar (Generate / Check / Refine). This is the
                  visible entry point for the external LanguageTool grammar check. */}
              <div className="cv-ai-toolbar full-width">
                <div className="cv-ai-toolbar-row">
                  <label className="cv-inline-field">Target role
                    <input value={targetRole} onChange={(event) => setTargetRole(event.target.value)} placeholder="Frontend Intern" />
                  </label>
                  <label className="cv-inline-field">Tone
                    <select value={tone} onChange={(event) => setTone(event.target.value)}>
                      {TONE_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                    </select>
                  </label>
                </div>
                <div className="cv-ai-buttons">
                  <ProButton pro={pro} onBlocked={requirePro} onClick={generateSummary}>
                    <Sparkles size={14} /> Generate with AI
                  </ProButton>
                  <ProButton
                    pro={pro}
                    onBlocked={requirePro}
                    onClick={() => checkWithAi({ kind: "summary", label: "Professional Summary", field: "summary" })}
                  >
                    <Check size={14} /> Check with AI
                  </ProButton>
                  <ProButton
                    pro={pro}
                    onBlocked={requirePro}
                    onClick={() => refineWithAi({ kind: "summary", label: "Professional Summary", field: "summary" })}
                  >
                    <Wand2 size={14} /> Refine with AI
                  </ProButton>
                </div>
                <p className="cv-ai-hint">
                  <strong>Check with AI</strong> fixes spelling, grammar and tone with LanguageTool.{" "}
                  <strong>Refine with AI</strong> rewrites the text with Gemini. Both suggest changes — you accept them.
                </p>
              </div>
            </div>
          </details>

          {/* 23101106-CV Builder: education rows — the "education" array of the CV document. */}
          <details open>
            <summary>Education</summary>
            {cv.education.map((item, index) => (
              <div className="repeat-block" key={index}>
                <button
                  type="button"
                  className="remove-button"
                  aria-label="Remove education"
                  onClick={() => setCV((current) => ({
                    ...current,
                    education: current.education.filter((_, itemIndex) => itemIndex !== index),
                  }))}
                >
                  <Trash2 size={15} />
                </button>
                <div className="form-grid">
                  <label>Institution
                    <input value={item.institution} onChange={(e) => setEducation(index, "institution", e.target.value)} placeholder="BRAC University" />
                  </label>
                  <label>Degree
                    <input value={item.degree} onChange={(e) => setEducation(index, "degree", e.target.value)} placeholder="BSc in Computer Science" />
                  </label>
                  <label>Major
                    <input value={item.major || ""} onChange={(e) => setEducation(index, "major", e.target.value)} placeholder="Computer Science" />
                  </label>
                  <label>CGPA
                    <input value={item.cgpa} onChange={(e) => setEducation(index, "cgpa", e.target.value)} placeholder="3.80" />
                  </label>
                  <div className="year-grid">
                    <label>Start
                      <input value={item.startYear} onChange={(e) => setEducation(index, "startYear", e.target.value)} placeholder="2023" />
                    </label>
                    <label>End
                      <input value={item.endYear} onChange={(e) => setEducation(index, "endYear", e.target.value)} placeholder="2027" />
                    </label>
                  </div>
                </div>
              </div>
            ))}
            <button className="add-button" onClick={() => setCV((current) => ({
              ...current,
              education: [...current.education, structuredClone(emptyEducation)],
            }))}>
              <Plus size={15} /> Add education
            </button>
          </details>

          {/* 23101106-CV Builder: skills array (string list, used later by the ATS match). */}
          <details open>
            <summary>Skills</summary>
            <div className="skill-entry">
              <input
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={handleSkillKey}
                placeholder="Type a skill and press Enter"
              />
              <button type="button" onClick={handleAddSkill}><Plus size={16} /></button>
            </div>
            <div className="skill-pills">
              {cv.skills.map((skill) => (
                <span key={skill}>
                  {skill}
                  <button
                    type="button"
                    aria-label={`Remove ${skill}`}
                    onClick={() => setCV((current) => ({
                      ...current,
                      skills: current.skills.filter((item) => item !== skill),
                    }))}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          </details>

          {/* 23101106-CV Builder: projects array — each one has its own Check / Refine buttons. */}
          <details open>
            <summary>Projects</summary>
            {cv.projects.map((item, index) => (
              <div className="repeat-block" key={index}>
                <button
                  type="button"
                  className="remove-button"
                  aria-label="Remove project"
                  onClick={() => setCV((current) => ({
                    ...current,
                    projects: current.projects.filter((_, itemIndex) => itemIndex !== index),
                  }))}
                >
                  <Trash2 size={15} />
                </button>
                <div className="form-grid">
                  <label>Project title
                    <input value={item.title} onChange={(e) => setProject(index, "title", e.target.value)} placeholder="GigCampus Marketplace" />
                  </label>
                  <label>Live link
                    <input value={item.liveLink} onChange={(e) => setProject(index, "liveLink", e.target.value)} placeholder="https://" />
                  </label>
                  <label className="full-width">Description
                    <textarea value={item.description} onChange={(e) => setProject(index, "description", e.target.value)} placeholder="Describe what you built and your contribution..." />
                  </label>
                  <div className="cv-ai-buttons full-width">
                    <ProButton
                      pro={pro}
                      onBlocked={requirePro}
                      onClick={() => checkWithAi({ kind: "project", index, field: "project_description", label: item.title || `Project ${index + 1}` })}
                    >
                      <Check size={13} /> Check with AI
                    </ProButton>
                    <ProButton
                      pro={pro}
                      onBlocked={requirePro}
                      onClick={() => refineWithAi({ kind: "project", index, field: "project_description", label: item.title || `Project ${index + 1}` })}
                    >
                      <Wand2 size={13} /> Refine with AI
                    </ProButton>
                  </div>
                  <label className="full-width">Tech stack
                    <input
                      value={(item.techStack || []).join(", ")}
                      onChange={(e) => setProject(index, "techStack", e.target.value.split(",").map((part) => part.trim()).filter(Boolean))}
                      placeholder="React, Node.js, MongoDB"
                    />
                  </label>
                </div>
              </div>
            ))}
            <button className="add-button" onClick={() => setCV((current) => ({
              ...current,
              projects: [...current.projects, structuredClone(emptyProject)],
            }))}>
              <Plus size={15} /> Add project
            </button>
          </details>

          <details open>
            <summary>Additional sections</summary>
            <p className="cv-section-help">Add any sections you need, such as Work Experience, Certifications, Awards, Volunteering, or Publications.</p>
            {cv.customSections.map((section, index) => (
              <div className="repeat-block" key={`${section.title}-${index}`}>
                <button
                  type="button"
                  className="remove-button"
                  aria-label={`Remove ${section.title} section`}
                  onClick={() => setCV((current) => ({
                    ...current,
                    customSections: current.customSections.filter((_, sectionIndex) => sectionIndex !== index),
                  }))}
                ><Trash2 size={15} /></button>
                <div className="form-grid">
                  <label className="full-width">Section title
                    <input value={section.title} onChange={(event) => setCV((current) => ({
                      ...current,
                      customSections: current.customSections.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item),
                    }))} maxLength={80} />
                  </label>
                  <label className="full-width">Details
                    <textarea value={section.content} onChange={(event) => setCV((current) => ({
                      ...current,
                      customSections: current.customSections.map((item, itemIndex) => itemIndex === index ? { ...item, content: event.target.value } : item),
                    }))} maxLength={5000} />
                  </label>
                  <div className="cv-ai-buttons full-width">
                    <ProButton
                      pro={pro}
                      onBlocked={requirePro}
                      onClick={() => checkWithAi({ kind: "section", index, field: "custom_section", label: section.title || `Section ${index + 1}` })}
                    >
                      <Check size={13} /> Check with AI
                    </ProButton>
                    <ProButton
                      pro={pro}
                      onBlocked={requirePro}
                      onClick={() => refineWithAi({ kind: "section", index, field: "custom_section", label: section.title || `Section ${index + 1}` })}
                    >
                      <Wand2 size={13} /> Refine with AI
                    </ProButton>
                  </div>
                </div>
              </div>
            ))}
            <div className="cv-add-section">
              <input value={customSectionTitle} onChange={(event) => setCustomSectionTitle(event.target.value)} placeholder="New section title" maxLength={80} />
              <button type="button" className="add-button" onClick={addCustomSection}><Plus size={15} /> Add section</button>
            </div>
          </details>
        </section>

        <aside className="preview-panel">
          <div className="preview-toolbar">
            <span>Live preview · {CV_TEMPLATES.find((item) => item.id === template)?.name}</span>
            <span className="a4-label">A4</span>
          </div>
          <CvPreview cv={cv} template={template} innerRef={previewRef} trust={trust} />
        </aside>
      </div>
    </div>
  );
}
