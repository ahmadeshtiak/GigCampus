// 23101106-CV Builder — the printable CV (this is the "downloadable profile" part of the
// requirement). react-to-print turns this exact component into the PDF the student downloads.
// MODULE 1 / FEATURE 1 (freemium): the printable CV. One markup, four template skins
// (see cv-pro.css `.cv-preview.template-*`), so what the student previews is exactly what
// the PDF export prints.
//
// MODULE 3 / FEATURE 6: the public Trust Score is printed on the CV itself, so an employer
// reading the PDF sees the verified rating next to the contact details.
import { TrustBadge } from "../trust/TrustScoreCard";

export default function CvPreview({ cv, template = "classic", innerRef, trust }) {
  return (
    <div className={`cv-preview template-${template}`} ref={innerRef}>
      <header className="cv-header">
        {cv.personalInfo.photo && <img className="cv-profile-photo" src={cv.personalInfo.photo} alt="Profile" />}
        <h2>{cv.personalInfo.fullName || "Your Name"}</h2>
        <p>{[cv.personalInfo.email, cv.personalInfo.phone, cv.personalInfo.location].filter(Boolean).join("  |  ")}</p>
        <div className="cv-links">
          {[cv.personalInfo.website, cv.personalInfo.linkedin, cv.personalInfo.github].filter(Boolean).map((link) => (
            <span key={link}>{link}</span>
          ))}
        </div>
        {trust?.reviewCount > 0 && (
          <div className="cv-trust-line">
            <TrustBadge trust={trust} label="Trust Score" />
            <span className="cv-trust-note">verified reviews from completed GigCampus projects</span>
          </div>
        )}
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
                <p>{[item.institution, item.major].filter(Boolean).join(", ")}</p>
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

      {cv.customSections
        .filter((section) => section.title || section.content)
        .map((section, index) => (
          <section key={`${section.title}-${index}`}>
            {section.title && <h3>{section.title}</h3>}
            {section.content && <p className="cv-custom-content">{section.content}</p>}
          </section>
        ))}
    </div>
  );
}
