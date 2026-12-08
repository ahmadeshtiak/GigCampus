import { Navigate, NavLink, Outlet, Route, Routes } from "react-router-dom";
import { Building2, LayoutDashboard, ListChecks, LogOut, Plus, Users } from "lucide-react";
import PostJobFlow from "./PostJobFlow";
import MyJobPostings from "./MyJobPostings";
// MODULE 2 / FEATURE 3: Drag-and-drop hiring pipeline replaces the old applications table.
import EmployerApplications from "../applications/EmployerApplications";
import "./gigs.css";

const NAV = [
  { to: "/employer/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/employer/jobs", label: "My Job Postings", icon: ListChecks },
  { to: "/employer/jobs/new", label: "Create a Job", icon: Plus },
  { to: "/employer/applications", label: "Applications", icon: Users },
  { to: "/employer/company", label: "Company Profile", icon: Building2 },
];

function LogoMark() {
  return (
    <div className="gc-logo" aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <defs>
          <linearGradient id="gc-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3B82F6" />
            <stop offset="1" stopColor="#A21CAF" />
          </linearGradient>
        </defs>
        <path d="M24 8 4 18l20 10 16-8v12h4V18L24 8Z" fill="url(#gc-grad)" />
        <path d="M12 26v8c0 3 5.4 6 12 6s12-3 12-6v-8l-12 6-12-6Z" fill="url(#gc-grad)" opacity=".75" />
      </svg>
    </div>
  );
}

function Layout({ user, onLogout }) {
  return (
    <div className="gc-shell">
      <aside className="gc-sidebar">
        <div className="gc-logo-wrap"><LogoMark /></div>
        <nav className="gc-nav" aria-label="Employer navigation">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end>
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button type="button" className="gc-logout" onClick={onLogout}>
          <LogOut size={16} aria-hidden="true" />
          <span>Logout</span>
        </button>
      </aside>

      <div className="gc-body">
        <header className="gc-topbar">
          <p className="gc-brandname">Gig <span>Campus</span></p>
          <span className="gc-divider" aria-hidden="true" />
          <p className="gc-tagline">Find. Apply. Grow.</p>
          <div className="gc-avatar" title={user?.name} aria-label={`Signed in as ${user?.name}`}>
            {user?.name?.charAt(0).toUpperCase()}
          </div>
        </header>
        <main className="gc-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Placeholder({ title, note }) {
  return (
    <div className="gc-page">
      <h1>{title}</h1>
      <p className="gc-subtitle">{note}</p>
    </div>
  );
}

function EmployersOnly() {
  return (
    <div className="gc-shell">
      <main className="gc-main">
        <div className="gc-page">
          <h1>Employer accounts only</h1>
          <p className="gc-subtitle">Posting gigs needs an employer account. Register a new account and choose “Employer”.</p>
          <p className="gc-subtitle"><NavLink to="/" className="gc-link">← Back to your dashboard</NavLink></p>
        </div>
      </main>
    </div>
  );
}

// Mounted at /employer/* in App.jsx
export default function EmployerApp({ user, onLogout }) {
  if (user?.role !== "employer") return <EmployersOnly />;

  return (
    <Routes>
      <Route element={<Layout user={user} onLogout={onLogout} />}>
        <Route index element={<Navigate to="jobs" replace />} />
        <Route path="dashboard" element={<Placeholder title="Dashboard" note="Coming soon." />} />
        <Route path="jobs" element={<MyJobPostings />} />
        <Route path="jobs/new" element={<PostJobFlow />} />
        {/* MODULE 2 / FEATURE 1: Employers review applications and set the status shown to students. */}
        <Route path="applications" element={<EmployerApplications />} />
        <Route path="company" element={<Placeholder title="Company Profile" note="Coming soon." />} />
        <Route path="*" element={<Navigate to="jobs" replace />} />
      </Route>
    </Routes>
  );
}
