import { Navigate, NavLink, Outlet, Route, Routes } from "react-router-dom";
import { Award, BadgeCheck, CreditCard, LayoutDashboard, ListChecks, Plus, Receipt, Star, Users, UserRound } from "lucide-react";
import PostJobFlow from "./PostJobFlow";
import MyJobPostings from "./MyJobPostings";
// MODULE 2 / FEATURE 3: Drag-and-drop hiring pipeline replaces the old applications table.
import EmployerApplications from "../applications/EmployerApplications";
import Profile from "../profile/Profile";
import AccountActions from "../profile/AccountActions";
import Ledger from "../ledger/Ledger";
import PendingPayments from "../ledger/PendingPayments";
import { Milestones } from "../milestones/Milestones";
import Certificates from "../certificates/Certificates"; // [23201097]
// Freemium: SME Pro plan page for employers (shared component, role-aware).
import Subscription from "../billing/Subscription";

// MODULE 3 / FEATURE 3: Import employer contract workspace [23101024]
import Contracts from "../contracts/Contracts";

import Leaderboard from "../leaderboard/Leaderboard";
// MODULE 3 / FEATURE 6: two-way reviews + the company's public Trust Score.
import TrustCenter from "../trust/TrustCenter";
import earningsIllustration from "../../assets/earnings-card.svg";
import "./gigs.css";

const NAV = [
  { to: "/employer/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/employer/jobs", label: "My Job Postings", icon: ListChecks },
  { to: "/employer/jobs/new", label: "Create a Job", icon: Plus },
  { to: "/employer/applications", label: "Applications", icon: Users },
  { to: "/employer/milestones", label: "Assignments", icon: ListChecks },

  // MODULE 3 / FEATURE 3: Employer contract navigation [23101024]
  { to: "/employer/contracts", label: "Digital Contracts", icon: ListChecks },

  { to: "/employer/certificates", label: "Certificates", icon: Award },
  { to: "/employer/payments", label: "Pending payments", icon: CreditCard },
  { to: "/employer/ledger", label: "Payment receipts", icon: Receipt },
  { to: "/employer/trust", label: "Trust & reviews", icon: Star },
  // Freemium: SME Pro upgrade / billing for employers.
  { to: "/employer/upgrade", label: "SME Pro", icon: BadgeCheck },
  { to: "/employer/profile", label: "Profile", icon: UserRound },
  { to: "/employer/leaderboard", label: "University rankings", icon: Award },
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
      </aside>

      <div className="gc-body">
        <header className="gc-topbar">
          <p className="gc-brandname">Gig <span>Campus</span></p>
          <span className="gc-divider" aria-hidden="true" />
          <p className="gc-tagline">Find. Apply. Grow.</p>
          <AccountActions user={user} profilePath="/employer/profile" onLogout={onLogout} />
        </header>
        <main className="gc-main">
          <Outlet />
        </main>
      </div>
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

function EmployerDashboard({ user }) {
  return (
    <div className="gc-page employer-dashboard">
      <div className="employer-dashboard-welcome">
        <div><p className="gc-subtitle">Employer workspace</p><h1>Welcome back, {user?.name}</h1><p>Manage your hiring, track paid work, and meet the next generation of talent.</p></div>
        <img src={earningsIllustration} alt="Illustration of recorded earnings and payments" />
      </div>
      <div className="employer-dashboard-links">
        <NavLink to="/employer/jobs"><ListChecks size={18} /><strong>Manage job postings</strong><span>Review open, paused, and closed opportunities.</span></NavLink>
        <NavLink to="/employer/applications"><Users size={18} /><strong>Review applications</strong><span>Keep each candidate's hiring process moving.</span></NavLink>
        <NavLink to="/employer/milestones"><ListChecks size={18} /><strong>Manage assignments</strong><span>Create staged tasks for hired students.</span></NavLink>
        <NavLink to="/employer/payments"><CreditCard size={18} /><strong>Pending payments</strong><span>Settle approved tasks and monthly payments.</span></NavLink>
        <NavLink to="/employer/ledger"><Receipt size={18} /><strong>Payment receipts</strong><span>Record releases and download B2B receipts.</span></NavLink>
        <NavLink to="/employer/trust"><Star size={18} /><strong>Trust &amp; reviews</strong><span>Rate students and grow your company Trust Score.</span></NavLink>
      </div>
    </div>
  );
}

// Mounted at /employer/* in App.jsx
export default function EmployerApp({ user, onLogout, onProfileUpdated }) {
  if (user?.role !== "employer") return <EmployersOnly />;

  return (
    <Routes>
      <Route element={<Layout user={user} onLogout={onLogout} />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<EmployerDashboard user={user} />} />
        <Route path="jobs" element={<MyJobPostings />} />
        <Route path="jobs/new" element={<PostJobFlow />} />
        {/* 23101106-Application Kanban Board: employer side — the status chosen here is what
            moves the student's card into another Kanban column. */}
        {/* MODULE 2 / FEATURE 1: Employers review applications and set the status shown to students. */}
        <Route path="applications" element={<EmployerApplications />} />
        <Route path="milestones" element={<Milestones user={user} />} />
        {/* MODULE 3 / FEATURE 3: Employer digital contract workspace [23101024] */}
        <Route path="contracts" element={<Contracts user={user} />} />
        <Route path="payments" element={<PendingPayments />} />
        <Route path="certificates" element={<Certificates user={user} />} />
        <Route path="company" element={<Navigate to="/employer/profile" replace />} />
        <Route path="upgrade" element={<Subscription user={user} onUserUpdated={onProfileUpdated} />} />
        <Route path="profile" element={<Profile user={user} onProfileUpdated={onProfileUpdated} />} />
        <Route path="ledger" element={<Ledger user={user} />} />
        {/* MODULE 3 / FEATURE 6: rate students after a project concludes; see the company Trust Score. */}
        <Route path="trust" element={<TrustCenter user={user} />} />
        <Route path="leaderboard" element={<Leaderboard />} />
        <Route path="*" element={<Navigate to="jobs" replace />} />
      </Route>
    </Routes>
  );
}
