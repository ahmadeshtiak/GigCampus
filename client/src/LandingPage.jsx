import {
  ArrowDown,
  ArrowRight,
  BellRing,
  BriefcaseBusiness,
  Check,
  CodeXml,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Search,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import "./LandingPage.css";
import campusIllustration from "./assets/campus-hero.svg";
import earningsIllustration from "./assets/earnings-card.svg";
import universityIllustration from "./assets/university-card.svg";

const studentFeatures = [
  {
    icon: Search,
    title: "Find the right gig",
    description: "Explore student-friendly roles and save searches that fit your goals.",
    tone: "violet",
  },
  {
    icon: LayoutDashboard,
    title: "Know where you stand",
    description: "Follow each application from Applied to Hired on one clear board.",
    tone: "mint",
  },
  {
    icon: FileText,
    title: "Show up prepared",
    description: "Build a polished CV and bring your GitHub work into your profile.",
    tone: "amber",
  },
  {
    icon: BellRing,
    title: "Catch new openings",
    description: "Save your search criteria and get email alerts for matching gigs.",
    tone: "blue",
  },
];

function Logo({ light = false }) {
  return (
    <Link className={`landing-logo${light ? " landing-logo-light" : ""}`} to="/" aria-label="GigCampus home">
      <span className="landing-logo-mark"><GraduationCap size={19} strokeWidth={2.5} /></span>
      <span>Gig<span className="landing-logo-accent">Campus</span></span>
    </Link>
  );
}

function BoardPreview() {
  return (
    <div className="landing-preview-wrap" aria-label="Illustration of the GigCampus application board">
      <div className="landing-preview-orbit landing-preview-orbit-one" />
      <div className="landing-preview-orbit landing-preview-orbit-two" />
      <div className="landing-preview-card">
        <div className="landing-preview-heading">
          <div>
            <span className="landing-preview-kicker">A sample dashboard</span>
            <h2>Application board</h2>
          </div>
          <span className="landing-live"><span /> Status updates</span>
        </div>
        <div className="landing-preview-stats">
          <span><b>05</b> applications</span>
          <span><b>02</b> in progress</span>
          <span><b>01</b> offer</span>
        </div>
        <div className="landing-preview-columns">
          <div className="landing-preview-column">
            <div className="landing-preview-column-title"><span className="preview-dot applied-dot" /> Applied <b>2</b></div>
            <div className="landing-preview-job">
              <span className="preview-job-mark mark-violet">N</span>
              <div><strong>Frontend intern</strong><small>Northstar Studio</small></div>
              <ArrowRight size={14} />
            </div>
            <div className="landing-preview-job">
              <span className="preview-job-mark mark-blue">P</span>
              <div><strong>Web developer</strong><small>Pixel & Co.</small></div>
              <ArrowRight size={14} />
            </div>
          </div>
          <div className="landing-preview-column">
            <div className="landing-preview-column-title"><span className="preview-dot interview-dot" /> Interviewing <b>1</b></div>
            <div className="landing-preview-job">
              <span className="preview-job-mark mark-amber">M</span>
              <div><strong>Product design</strong><small>Madeby Studio</small></div>
              <ArrowRight size={14} />
            </div>
          </div>
          <div className="landing-preview-column">
            <div className="landing-preview-column-title"><span className="preview-dot hired-dot" /> Hired <b>1</b></div>
            <div className="landing-preview-job">
              <span className="preview-job-mark mark-mint">F</span>
              <div><strong>Research assistant</strong><small>Fieldnotes Lab</small></div>
              <Check size={14} />
            </div>
          </div>
        </div>
        <div className="landing-preview-footer">
          <span className="landing-mini-avatars"><i>J</i><i>A</i><i>+</i></span>
          <span>Everything for your next step, together.</span>
          <Sparkles size={15} />
        </div>
      </div>
      <div className="landing-float-card landing-float-cv">
        <span className="landing-float-icon"><FileText size={17} /></span>
        <span><strong>CV builder</strong><small>Ready when you are</small></span>
        <Check size={15} />
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-header-inner">
          <Logo />
          <nav className="landing-nav" aria-label="Landing page navigation">
            <a href="#for-students">For students</a>
            <a href="#for-employers">For employers</a>
            <a href="#how-it-works">How it works</a>
            <Link to="/leaderboard">University leaderboard</Link>
          </nav>
          <div className="landing-header-actions">
            <Link className="landing-login-link" to="/login">Log in</Link>
            <Link className="landing-button landing-button-small" to="/register">Get started <ArrowRight size={15} /></Link>
          </div>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-inner">
            <div className="landing-hero-copy">
              <div className="landing-eyebrow"><span className="landing-eyebrow-icon"><Sparkles size={14} /></span> A campus-to-career launchpad</div>
              <h1>Your next opportunity <span>starts here.</span></h1>
              <p className="landing-hero-description">
                Find gigs that fit your student life, build a profile that shows what you can do, and keep every application moving forward.
              </p>
              <div className="landing-hero-actions">
                <Link className="landing-button" to="/register">Create your free account <ArrowRight size={17} /></Link>
                <a className="landing-text-link" href="#how-it-works">See how it works <ArrowDown size={15} /></a>
              </div>
              <div className="landing-hero-note">
                <span className="landing-note-check"><Check size={13} /></span>
                For students ready to get started — and employers ready to meet them.
              </div>
            </div>
            <BoardPreview />
          </div>
          <div className="landing-hero-bottom">
            <div><span className="landing-bottom-icon"><BriefcaseBusiness size={16} /></span> Find meaningful gigs</div>
            <div><span className="landing-bottom-icon"><FileText size={16} /></span> Put your best work forward</div>
            <div><span className="landing-bottom-icon"><LayoutDashboard size={16} /></span> Stay on top of every application</div>
          </div>
        </section>

        <section className="landing-section landing-students" id="for-students">
          <div className="landing-section-heading">
            <span className="landing-section-label">For students</span>
            <h2>Build momentum, one opportunity at a time.</h2>
            <p>All the practical tools to help you find work, get ready, and see your progress.</p>
          </div>
          <div className="landing-feature-grid">
            {studentFeatures.map(({ icon: Icon, title, description, tone }) => (
              <article className="landing-feature-card" key={title}>
                <span className={`landing-feature-icon tone-${tone}`}><Icon size={20} /></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-how" id="how-it-works">
          <div className="landing-how-inner">
            <div className="landing-section-heading landing-how-heading">
              <span className="landing-section-label">A simple way forward</span>
              <h2>From looking to landing.</h2>
              <p>Keep your job search organized without making it another full-time job.</p>
            </div>
            <div className="landing-steps">
              <article className="landing-step">
                <span className="landing-step-number">01</span>
                <span className="landing-step-icon"><Search size={20} /></span>
                <h3>Discover</h3>
                <p>Browse gigs and save the searches that match what you want to do.</p>
              </article>
              <article className="landing-step">
                <span className="landing-step-number">02</span>
                <span className="landing-step-icon"><FileText size={20} /></span>
                <h3>Get ready</h3>
                <p>Shape your CV, showcase your GitHub portfolio, and apply with confidence.</p>
              </article>
              <article className="landing-step">
                <span className="landing-step-number">03</span>
                <span className="landing-step-icon"><LayoutDashboard size={20} /></span>
                <h3>Keep moving</h3>
                <p>See each application’s latest status and know what needs your attention.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="landing-impact">
          <div className="landing-impact-art">
            <img className="landing-impact-campus" src={campusIllustration} alt="Students building projects and careers on campus" />
            <img className="landing-impact-earnings" src={earningsIllustration} alt="An illustrated student payment record" />
          </div>
          <div className="landing-impact-copy">
            <span className="landing-section-label">Real progress, together</span>
            <h2>Talent that lifts a whole campus.</h2>
            <p>Students build experience and earnings while employers meet emerging talent. Our public university leaderboard celebrates the communities behind that progress.</p>
            <Link className="landing-button" to="/leaderboard">Explore university rankings <ArrowRight size={16} /></Link>
            <img src={universityIllustration} alt="" aria-hidden="true" />
          </div>
        </section>

        <section className="landing-employers" id="for-employers">
          <div className="landing-employer-icon"><UsersRound size={23} /></div>
          <div className="landing-employer-copy">
            <span className="landing-section-label">For employers</span>
            <h2>Meet the next generation of talent.</h2>
            <p>Create and publish gig opportunities, refine job descriptions with AI, and review applicants as their status moves forward.</p>
          </div>
          <ul className="landing-employer-list">
            <li><Check size={15} /> Create and manage gig postings</li>
            <li><Check size={15} /> Polish descriptions with the AI enhancer</li>
            <li><Check size={15} /> Review applicants and update their status</li>
          </ul>
          <Link className="landing-employer-link" to="/register">Create an employer account <ArrowRight size={16} /></Link>
        </section>

        <section className="landing-cta">
          <div className="landing-cta-sparkle landing-cta-sparkle-one"><Sparkles size={23} /></div>
          <div className="landing-cta-sparkle landing-cta-sparkle-two"><CodeXml size={24} /></div>
          <span className="landing-section-label">Your next chapter is closer than you think</span>
          <h2>Make your next move count.</h2>
          <p>Start exploring opportunities and bring your skills into view.</p>
          <Link className="landing-button landing-button-light" to="/register">Join GigCampus <ArrowRight size={16} /></Link>
        </section>
      </main>

      <footer className="landing-footer">
        <Logo light />
        <span>Find. Apply. Grow.</span>
        <div><Link to="/login">Log in</Link><Link to="/register">Create account</Link></div>
        <small>© GigCampus</small>
      </footer>
    </div>
  );
}
