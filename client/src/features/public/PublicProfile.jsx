// MODULE 3 / FEATURE 6: public pages that carry the Trust Score.
//   /campus/students/:userId  -> the student's CV + Trust Score (for employers)
//   /campus/companies/:userId -> the employer's company page + Trust Score (for students)
// Both are readable without signing in, so a Trust Score can be checked before registering.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, BriefcaseBusiness, CalendarDays, ExternalLink, GraduationCap, MapPin, ShieldCheck } from "lucide-react";
import api from "../../services/api";
import TrustScoreCard, { Stars, TrustBadge } from "../trust/TrustScoreCard";
import "../trust/trust.css";
import "./public.css";

function PublicShell({ children, kind }) {
  return (
    <div className="pub-page">
      <header className="pub-topbar">
        <Link to="/" className="pub-brand">
          <span className="pub-brand-mark">G</span> GigCampus
        </Link>
        <div className="pub-topbar-actions">
          <Link to="/login" className="pub-link">Log in</Link>
          <Link to="/register" className="pub-cta">
            {kind === "employer" ? "Hire students" : "Join free"} <ArrowRight size={14} />
          </Link>
        </div>
      </header>
      <main className="pub-main">{children}</main>
      <footer className="pub-footer">
        <ShieldCheck size={14} /> Trust Scores are built only from reviews left after a paid,
        completed project on GigCampus. Contact details stay private.
      </footer>
    </div>
  );
}

function ReviewList({ reviews, emptyText }) {
  if (!reviews?.length) return <p className="pub-empty">{emptyText}</p>;
  return (
    <ul className="pub-reviews">
      {reviews.map((review) => (
        <li key={review.id}>
          <div className="pub-review-head">
            <strong>{review.author.displayName}</strong>
            <span className="pub-review-stars"><Stars value={review.score} size={12} /> {review.score}/5</span>
          </div>
          {review.author.subtitle && <span className="pub-review-sub">{review.author.subtitle}</span>}
          {review.comment && <p>“{review.comment}”</p>}
          <span className="pub-review-project">
            {review.project.title}
            {review.project.completedAt ? ` · ${new Date(review.project.completedAt).toLocaleDateString()}` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PublicStudentCV() {
  const { userId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.get(`/public/students/${userId}`)
      .then((response) => active && setData(response.data))
      .catch((requestError) => active && setError(requestError.response?.data?.message || "This profile is not available."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [userId]);

  if (loading) return <PublicShell kind="student"><p className="pub-state">Loading profile…</p></PublicShell>;
  if (error) return <PublicShell kind="student"><p className="pub-state error">{error}</p></PublicShell>;

  const { student, cv, trust } = data;

  return (
    <PublicShell kind="student">
      <div className="pub-layout">
        <article className="pub-cv">
          <header className="pub-cv-head">
            {cv.personalInfo.photo && <img className="pub-avatar" src={cv.personalInfo.photo} alt="" />}
            <div>
              <h1>{student.name}</h1>
              <p className="pub-headline">{student.headline || (student.university ? `${student.university} student` : "Student")}</p>
              <div className="pub-meta-row">
                {student.university && <span><GraduationCap size={13} /> {student.university}</span>}
                {cv.personalInfo.location && <span><MapPin size={13} /> {cv.personalInfo.location}</span>}
                {student.completedProjects > 0 && (
                  <span><BriefcaseBusiness size={13} /> {student.completedProjects} completed project{student.completedProjects === 1 ? "" : "s"}</span>
                )}
                {student.memberSince && <span><CalendarDays size={13} /> Joined {new Date(student.memberSince).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</span>}
              </div>
              <div className="pub-cv-actions">
                <TrustBadge trust={trust} label="Trust Score" />
                <Link className="pub-cta small" to="/register">Hire this student <ArrowRight size={13} /></Link>
              </div>
            </div>
          </header>

          {cv.personalInfo.summary && (
            <section className="pub-section">
              <h2>Professional Summary</h2>
              <p>{cv.personalInfo.summary}</p>
            </section>
          )}

          {cv.education.length > 0 && (
            <section className="pub-section">
              <h2>Education</h2>
              {cv.education.map((item, index) => (
                <div className="pub-row" key={index}>
                  <div>
                    <strong>{item.degree || item.major}</strong>
                    <span>{[item.institution, item.major].filter(Boolean).join(", ")}</span>
                  </div>
                  <div className="pub-row-meta">
                    {item.startYear || item.endYear ? `${item.startYear}${item.endYear ? ` – ${item.endYear}` : ""}` : ""}
                    {item.cgpa && <em>CGPA {item.cgpa}</em>}
                  </div>
                </div>
              ))}
            </section>
          )}

          {cv.skills.length > 0 && (
            <section className="pub-section">
              <h2>Skills</h2>
              <div className="pub-skills">
                {cv.skills.map((skill) => <span key={skill}>{skill}</span>)}
              </div>
            </section>
          )}

          {cv.projects.length > 0 && (
            <section className="pub-section">
              <h2>Projects</h2>
              {cv.projects.map((project, index) => (
                <div className="pub-project" key={index}>
                  <div className="pub-project-head">
                    <strong>{project.title}</strong>
                    {project.liveLink && (
                      <a href={project.liveLink} target="_blank" rel="noreferrer">
                        {project.liveLink.replace(/^https?:\/\//, "")} <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                  {project.description && <p>{project.description}</p>}
                  {project.techStack?.length > 0 && <em>{project.techStack.join(" · ")}</em>}
                </div>
              ))}
            </section>
          )}

          {cv.customSections.filter((section) => section.title || section.content).map((section, index) => (
            <section className="pub-section" key={index}>
              {section.title && <h2>{section.title}</h2>}
              {section.content && <p className="pub-preline">{section.content}</p>}
            </section>
          ))}
        </article>

        <aside className="pub-side">
          <TrustScoreCard
            trust={trust}
            title="Public Trust Score"
            subtitle="Aggregated from the reviews employers left after a paid, completed project."
          />
          <section className="pub-card">
            <h2>Reviews</h2>
            <ReviewList reviews={trust.reviews} emptyText="No reviews yet — this student has not completed a rated project." />
          </section>
        </aside>
      </div>
    </PublicShell>
  );
}

export function PublicCompanyPage() {
  const { userId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.get(`/public/employers/${userId}`)
      .then((response) => active && setData(response.data))
      .catch((requestError) => active && setError(requestError.response?.data?.message || "This company page is not available."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [userId]);

  if (loading) return <PublicShell kind="employer"><p className="pub-state">Loading company…</p></PublicShell>;
  if (error) return <PublicShell kind="employer"><p className="pub-state error">{error}</p></PublicShell>;

  const { employer, trust, openGigs } = data;

  return (
    <PublicShell kind="employer">
      <div className="pub-layout">
        <article className="pub-cv">
          <header className="pub-cv-head">
            {employer.avatarUrl
              ? <img className="pub-avatar square" src={employer.avatarUrl} alt="" />
              : <span className="pub-company-mark">{employer.companyName?.charAt(0) || "G"}</span>}
            <div>
              <h1>{employer.companyName}</h1>
              <p className="pub-headline">{employer.headline || "SME hiring student talent on GigCampus"}</p>
              <div className="pub-meta-row">
                {employer.location && <span><MapPin size={13} /> {employer.location}</span>}
                <span><BriefcaseBusiness size={13} /> {openGigs.length} open gig{openGigs.length === 1 ? "" : "s"}</span>
                {employer.completedProjects > 0 && (
                  <span><ShieldCheck size={13} /> {employer.completedProjects} completed project{employer.completedProjects === 1 ? "" : "s"}</span>
                )}
                {employer.website && (
                  <a href={employer.website} target="_blank" rel="noreferrer"><ExternalLink size={13} /> {employer.website.replace(/^https?:\/\//, "")}</a>
                )}
              </div>
              <div className="pub-cv-actions">
                <TrustBadge trust={trust} label="Company Trust" />
                <Link className="pub-cta small" to="/register">Apply as a student <ArrowRight size={13} /></Link>
              </div>
            </div>
          </header>

          {employer.bio && (
            <section className="pub-section">
              <h2>About the company</h2>
              <p>{employer.bio}</p>
            </section>
          )}

          <section className="pub-section">
            <h2>Open gigs</h2>
            {openGigs.length === 0 ? (
              <p className="pub-empty">No open gigs right now.</p>
            ) : (
              <ul className="pub-gigs">
                {openGigs.map((gig) => (
                  <li key={gig.id}>
                    <div>
                      <strong>{gig.title}</strong>
                      <span>
                        {[gig.jobType, gig.workMode, gig.location].filter(Boolean).join(" · ")}
                      </span>
                      {gig.skills?.length > 0 && <em>{gig.skills.slice(0, 6).join(" · ")}</em>}
                    </div>
                    <span className="pub-gig-pay">
                      {gig.stipend ? `৳${Number(gig.stipend).toLocaleString("en-BD")}` : "Negotiable"}
                      {gig.paymentPeriod ? <small> / {gig.paymentPeriod.toLowerCase()}</small> : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </article>

        <aside className="pub-side">
          <TrustScoreCard
            trust={trust}
            title="Company Trust Score"
            subtitle="Aggregated from the reviews students left after a paid, completed project."
          />
          <section className="pub-card">
            <h2>Reviews from students</h2>
            <ReviewList reviews={trust.reviews} emptyText="No reviews yet — this company has not completed a rated project." />
          </section>
        </aside>
      </div>
    </PublicShell>
  );
}
