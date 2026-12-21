import { useEffect, useRef, useState } from "react";
import { BrowserRouter, Navigate, NavLink, Route, Routes } from "react-router-dom";
import { useReactToPrint } from "react-to-print";
import {
  BriefcaseBusiness,
  Award,
  Check,
  CodeXml,
  Download,
  LayoutDashboard,
  ListChecks,
  Menu,
  Plus,
  Receipt,
  Save,
  Search,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import api from "./services/api";
import "./App.css";

import Auth from "./Auth"; //Imports the authentication page (Login and Registration) into App.jsx. [by-23101024]
import LandingPage from "./LandingPage";


import EmployerApp from "./features/gigs/EmployerApp"; // Feature 3: employer gig posting + AI Job Description Enhancer
import SavedSearches from "./SavedSearches";  //Importing SavedSearches.jsx content into App.jsx / ((1. in short, allows App.jsx to display your Saved Searches page when someone visits the /saved-searches route)) [by-23101024]
import GitHubPortfolio from "./GitHubPortfolio";
import { ApplicationBoard, ExploreGigs } from "./features/applications/Applications";
import { Milestones } from "./features/milestones/Milestones";

// MODULE 3 / FEATURE 3: Import digital contract interface [23101024]
import Contracts from "./features/contracts/Contracts";
import Reviews, { TrustScoreBadge } from "./features/reviews/Reviews";
import { Star } from "lucide-react";

import Profile from "./features/profile/Profile";
import Ledger from "./features/ledger/Ledger";
import Leaderboard from "./features/leaderboard/Leaderboard";
import AdminDashboard from "./features/admin/AdminDashboard";
import AccountActions from "./features/profile/AccountActions";
import Invoices from "./features/invoices/Invoices";
import earningsArt from "./assets/earnings-card.svg";
import universityArt from "./assets/university-card.svg";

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
};

function DashboardLayout({ user, onLogout, onProfileUpdated }) { //updated to take user login/logout credentials [by-23101024]
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <span className="brand-mark">G</span>
          <span>GigCampus</span>
        </div>

        <nav className="nav-list" aria-label="Main navigation">
          <NavLink to="/" className="nav-item">
            <LayoutDashboard size={18} /> Overview
          </NavLink>
          <NavLink to="/cv-builder" className="nav-item">
            <UserRound size={18} /> CV Builder
          </NavLink>
          <NavLink to="/portfolio-sync" className="nav-item">
            <CodeXml size={18} /> GitHub Portfolio
          </NavLink>
          {user?.role === "employer" && <NavLink to="/post-gig" className="nav-item">
            <BriefcaseBusiness size={18} /> Post a Gig
          </NavLink>}
          <NavLink to="/gigs" className="nav-item">
            <Search size={18} /> Explore Gigs
          </NavLink>
          {/* MODULE 2 / FEATURE 1: Open the student's application Kanban board. */}
          <NavLink to="/applications" className="nav-item">
            <ListChecks size={18} /> My Applications
          </NavLink>
          <NavLink to="/milestones" className="nav-item">
            <Check size={18} /> Milestones
          </NavLink>

          {/* MODULE 3 / FEATURE 3: Student contract navigation [23101024] */}
          <NavLink to="/contracts" className="nav-item">
            <ListChecks size={18} /> Digital Contracts
          </NavLink>
          <NavLink to="/reviews" className="nav-item"><Sparkles size={18} /> Reviews</NavLink>

          {/*adding save search option to the dashboard on the leftside bar [by-23101024] */}
          <NavLink to="/saved-searches" className="nav-item"> {/*Creates clickable navigation link & Specifies which page to open when clicked [by-23101024]*/}
            <Save size={18} />Saved Searches {/*Saved Searches icon/text size=18 [by-23101024] */}
          </NavLink>
          <NavLink to="/ledger" className="nav-item"><ListChecks size={18} /> Earnings ledger</NavLink>
          <NavLink to="/invoices" className="nav-item"><Receipt size={18} /> Invoices</NavLink>
          <NavLink to="/leaderboard" className="nav-item"><Award size={18} /> University rankings</NavLink>
          <NavLink to="/profile" className="nav-item"><UserRound size={18} /> Profile</NavLink>
        </nav>

        {/* Updated to Displays the logged-in user's name, role, and first initial in the sidebar, instead of hardcoded estiake prfile [by - 23101024]*/}
        <div className="sidebar-footer"> {/*previously hardcoded estiak profile info in login, now updated to it add login so here we can display the login infos */}
          {user?.profile?.avatarUrl
            ? <img className="avatar sidebar-avatar-photo" src={user.profile.avatarUrl} alt="" />
            : <div className="avatar">{user?.name?.charAt(0).toUpperCase()}</div>}
          <div>
            <strong>{user?.name}</strong>
            <span>{user?.role}</span>
          </div>
        </div>
      </aside>

      {menuOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <button
            className="menu-button"
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={21} />
          </button>
          <AccountActions user={user} profilePath="/profile" onLogout={onLogout} />
        </header>

        <Routes>
          <Route path="/" element={<Overview user={user} />} /> {/* updated so dashbord gets current user info, instead of hardcoded user [by-23101024]} */}
          {/* Module 2 / Feature 2: Pass the authenticated student to CV Builder for ATS profile matching. */}
          <Route path="/cv-builder" element={<CVBuilder user={user} />} />
          <Route path="/portfolio-sync" element={<GitHubPortfolio />} />
          <Route path="/gigs" element={<ExploreGigs />} />
          {/* MODULE 2 / FEATURE 1: Show application statuses for the signed-in student. */}
          <Route path="/applications" element={<ApplicationBoard />} />
          <Route path="/milestones" element={<Milestones user={user} />} />

          {/* MODULE 3 / FEATURE 3: Student digital contract workspace [23101024] */}
          <Route path="/contracts" element={<Contracts user={user} />} />
          <Route path="/reviews" element={<Reviews user={user} />} />

          <Route path="/saved-searches" element={<SavedSearches />} /> {/*registerinf the Saved Searches page as a route in React / (1. in short - basically define url then display the Saved Search content when visiting the url) [by-23101024] */}
          <Route path="/profile" element={<Profile user={user} onProfileUpdated={onProfileUpdated} />} />
          <Route path="/ledger" element={<Ledger user={user} />} />
          <Route path="/invoices" element={<Invoices user={user} />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/post-gig" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />

        </Routes>
      </main>
    </div>
  );
}

function Overview({ user }) { //updated to view loged in user profile [by-23101024]
  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Student dashboard</p>
          <h1>Welcome back, {user?.name}</h1> {/* Updated to view username instead of hardcoded only estiak user */}
        </div>
      </div>
      <div className="overview-spotlight">
        <img src={earningsArt} alt="Illustration of student earnings and a payment record" />
        <div><p className="eyebrow">Campus impact</p><h2>Every milestone moves you forward.</h2><p>Keep your completed work and released earnings together.</p><NavLink to="/leaderboard">See university rankings <Award size={15} /></NavLink></div>
        <img className="overview-university-art" src={universityArt} alt="Illustration of a university leaderboard" />
      </div>
      <div className="overview-grid">
        <NavLink className="overview-card" to="/cv-builder">
          <span className="card-icon indigo"><UserRound size={20} /></span>
          <div>
            <h2>Build your CV</h2>
            <p>Create a polished profile for employers.</p>
          </div>
        </NavLink>
        <NavLink className="overview-card" to="/applications">
          <span className="card-icon indigo"><ListChecks size={20} /></span>
          <div>
            <h2>Track your applications</h2>
            <p>See every gig application and its latest status.</p>
          </div>
        </NavLink>
        <NavLink className="overview-card" to="/gigs">
          <span className="card-icon emerald"><BriefcaseBusiness size={20} /></span>
          <div>
            <h2>Explore opportunities</h2>
            <p>Find open gigs and apply to your next opportunity.</p>
          </div>
        </NavLink>
        <NavLink className="overview-card" to="/ledger">
          <span className="card-icon emerald"><ListChecks size={20} /></span>
          <div><h2>View earnings ledger</h2><p>Download receipts for payments released to you.</p></div>
        </NavLink>
        <NavLink className="overview-card" to="/invoices">
          <span className="card-icon emerald"><Receipt size={20} /></span>
          <div><h2>View invoices</h2><p>Access your tax receipts and earnings summary.</p></div>
        </NavLink>
      </div>
    </div>
  );
}

function CVBuilder({ user }) { // Module 2 / Feature 2: receives the authenticated student account.
  const [cv, setCV] = useState(structuredClone(emptyCV));
  const [userId, setUserId] = useState("");
  const [skillInput, setSkillInput] = useState("");
  const [status, setStatus] = useState("");
  const [grammarMatches, setGrammarMatches] = useState([]);
  const [checking, setChecking] = useState(false);
  const [customSectionTitle, setCustomSectionTitle] = useState("");
  const previewRef = useRef(null);

  // ---- Module 2 / Feature 2: Load the CV for the authenticated student ----
  useEffect(() => {
    const initialize = async () => {
      try {
        // Authenticated users are returned by Auth.jsx with an `id` property.
        // Use this same ID when loading/saving the CV so ATS can find it later.
        if (!user?.id) {
          setStatus("Please log in to load your CV.");
          return;
        }

        setUserId(user.id);

        const [cvResponse, profileResponse] = await Promise.all([
          api.get(`/cv/${user.id}`),
          api.get("/profile"),
        ]);
        if (cvResponse.data) {
          setCV({
            personalInfo: {
              ...emptyCV.personalInfo,
              ...cvResponse.data.personalInfo,
            },
            education: cvResponse.data.education?.length
              ? cvResponse.data.education
              : [structuredClone(emptyEducation)],
            skills: cvResponse.data.skills || [],
            projects: cvResponse.data.projects?.length
              ? cvResponse.data.projects
              : [structuredClone(emptyProject)],
            customSections: cvResponse.data.customSections || [],
          });
        }
        // Update user with trust score from profile
        if (profileResponse.data.user) {
          user.trustScore = profileResponse.data.user.trustScore;
          user.totalReviews = profileResponse.data.user.totalReviews;
        }
      } catch (error) {
        console.error("CV loading failed:", error);
        setStatus("Could not load your CV.");
      }
    };

    initialize();
  }, [user?.id]);
  // ---- End of Module 2 / Feature 2 addition ----

  const setPersonalInfo = (field, value) => {
    setCV((current) => ({
      ...current,
      personalInfo: { ...current.personalInfo, [field]: value },
    }));
  };

  const setEducation = (index, field, value) => {
    setCV((current) => ({
      ...current,
      education: current.education.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const setProject = (index, field, value) => {
    setCV((current) => ({
      ...current,
      projects: current.projects.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleAddSkill = () => {
    const skill = skillInput.trim();
    if (!skill) return;
    setCV((current) => ({
      ...current,
      skills: current.skills.includes(skill)
        ? current.skills
        : [...current.skills, skill],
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
    setCV((current) => ({
      ...current,
      customSections: [...current.customSections, { title, content: "" }],
    }));
    setCustomSectionTitle("");
  };

  const checkGrammar = async (field = "summary") => {
    const text = field === "summary"
      ? cv.personalInfo.summary
      : cv.projects.map((project) => project.description).join("\n");

    if (!text.trim()) {
      setGrammarMatches([]);
      setStatus("Enter some text before checking.");
      return;
    }

    setChecking(true);
    setStatus("");
    try {
      const response = await api.post("/cv/grammar-check", { text });
      setGrammarMatches(response.data.matches || []);
    } catch {
      setGrammarMatches([]);
      setStatus("Grammar service is unavailable.");
    } finally {
      setChecking(false);
    }
  };

  const applyReplacement = (match, replacement) => {
    if (!replacement) return;

    setCV((current) => {
      const personalSummary = current.personalInfo.summary;
      const updatedSummary = personalSummary.slice(0, match.offset)
        + replacement
        + personalSummary.slice(match.offset + match.length);

      if (updatedSummary !== personalSummary) {
        return {
          ...current,
          personalInfo: { ...current.personalInfo, summary: updatedSummary },
        };
      }

      let absoluteOffset = personalSummary.length + 1;
      const projects = current.projects.map((project) => {
        const start = absoluteOffset;
        const end = start + project.description.length;
        if (match.offset >= start && match.offset <= end) {
          const localOffset = match.offset - start;
          return {
            ...project,
            description:
              project.description.slice(0, localOffset)
              + replacement
              + project.description.slice(localOffset + match.length),
          };
        }
        absoluteOffset = end + 1;
        return project;
      });

      return { ...current, projects };
    });

    setGrammarMatches((matches) =>
      matches.filter((item) => item !== match)
    );
  };

  const saveCV = async () => {
    if (!userId) {
      setStatus("Connect MongoDB before saving.");
      return;
    }

    try {
      await api.post("/cv", { userId, ...cv });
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
          {status && (
            <span className={`status ${status.includes("Saved") ? "success" : ""}`}>
              {status.includes("Saved") && <Check size={14} />}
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
              </label>
              <div className="grammar-action full-width">
                <button className="button ai" onClick={() => checkGrammar("summary")} disabled={checking}>
                  <Sparkles size={15} /> {checking ? "Checking..." : "Check with AI"}
                </button>
              </div>
            </div>

            {grammarMatches.length > 0 && (
              <div className="grammar-matches">
                {grammarMatches.map((match, index) => (
                  <div className="grammar-match" key={index}>
                    <span>{match.message}</span>
                    {match.replacements?.slice(0, 3).map((replacement) => (
                      <button
                        type="button"
                        key={replacement.value}
                        onClick={() => applyReplacement(match, replacement.value)}
                      >
                        {replacement.value}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </details>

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
                  {/* MODULE 2 / FEATURE 3: Employers can filter applicants by this field. */}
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
            <span>Live preview</span>
            <span className="a4-label">A4</span>
          </div>
          <div className="cv-preview" ref={previewRef}>
            <header className="cv-header">
              {cv.personalInfo.photo && <img className="cv-profile-photo" src={cv.personalInfo.photo} alt="Profile" />}
              <h2>{cv.personalInfo.fullName || "Your Name"}</h2>
              <p>{[cv.personalInfo.email, cv.personalInfo.phone, cv.personalInfo.location].filter(Boolean).join("  |  ")}</p>
              {user?.trustScore > 0 && user?.totalReviews > 0 && (
                <div className="cv-trust-score-badge">
                  <Star size={12} fill="currentColor" />
                  <span>{user.trustScore.toFixed(1)}</span>
                  <span>({user.totalReviews} review{user.totalReviews !== 1 ? "s" : ""})</span>
                </div>
              )}
              <div className="cv-links">
                {[cv.personalInfo.website, cv.personalInfo.linkedin, cv.personalInfo.github].filter(Boolean).map((link) => (
                  <span key={link}>{link}</span>
                ))}
              </div>
            </header>

            {cv.personalInfo.summary && (
              <section>
                <h3>Professional Summary</h3>
                <p>{cv.personalInfo.summary}</p>
              </section>
            )}

            {cv.education.some((item) => item.institution || item.degree) && (
              <section>
                <h3>Education</h3>
                {cv.education.map((item, index) => (
                  <div className="cv-row" key={index}>
                    <div>
                      <strong>{item.degree}</strong>
                      <p>{item.institution}</p>
                    </div>
                    <div className="cv-meta">
                      {item.startYear || item.endYear ? `${item.startYear}${item.endYear ? ` – ${item.endYear}` : ""}` : ""}
                      {item.cgpa && <span>CGPA: {item.cgpa}</span>}
                    </div>
                  </div>
                ))}
              </section>
            )}

            {cv.skills.length > 0 && (
              <section>
                <h3>Skills</h3>
                <p className="cv-skills">{cv.skills.join("  ·  ")}</p>
              </section>
            )}

            {cv.projects.some((item) => item.title || item.description) && (
              <section>
                <h3>Projects</h3>
                {cv.projects.map((item, index) => (
                  <div className="cv-project" key={index}>
                    <div className="cv-project-title">
                      <strong>{item.title}</strong>
                      {item.liveLink && <span>{item.liveLink}</span>}
                    </div>
                    {item.description && <p>{item.description}</p>}
                    {item.techStack?.length > 0 && <em>{item.techStack.join(" · ")}</em>}
                  </div>
                ))}
              </section>
            )}
            {cv.customSections.filter((section) => section.title || section.content).map((section, index) => (
              <section key={`${section.title}-${index}`}>
                {section.title && <h3>{section.title}</h3>}
                {section.content && <p className="cv-custom-content">{section.content}</p>}
              </section>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

// Updated to Manages user authentication, restores the logged-in session, handles logout, and displays either the dashboard or authentication page.
export default function App() {
  const [user, setUser] = useState(() => { // Checks whether a user is already logged in by retrieving their JWT token and user information from localStorage.
    const token = localStorage.getItem("token");

    if (!token) return null;

    try {
      return JSON.parse(localStorage.getItem("user"));
    } catch {
      return null;
    }
  });

  const handleLogout = () => { // Removes the saved login credentials and logs the user out.
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  };

  const handleProfileUpdated = (updatedUser) => {
    const nextUser = { ...user, ...updatedUser };
    localStorage.setItem("user", JSON.stringify(nextUser));
    setUser(nextUser);
  };

  return ( // Displays the dashboard if logged in; otherwise, displays the Login and Registration page.
    <BrowserRouter>
      {user ? (
        <Routes>
          {user.role === "admin" ? <>
            <Route path="/admin/*" element={<AdminDashboard onLogout={handleLogout} />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </> : user.role === "employer" ? <>
            <Route path="/employer/*" element={<EmployerApp user={user} onLogout={handleLogout} onProfileUpdated={handleProfileUpdated} />} />
            <Route path="/" element={<Navigate to="/employer/dashboard" replace />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="*" element={<Navigate to="/employer/dashboard" replace />} />
          </> : <>
            <Route path="/employer/*" element={<Navigate to="/" replace />} />
            <Route path="/*" element={<DashboardLayout user={user} onLogout={handleLogout} onProfileUpdated={handleProfileUpdated} />} />
          </>}
        </Routes>
      ) : (
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/login" element={<Auth onAuthenticated={setUser} initialMode="login" />} />
          <Route path="/register" element={<Auth onAuthenticated={setUser} initialMode="register" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </BrowserRouter>
  );
}