import { useState } from "react";
import { BrowserRouter, Navigate, NavLink, Route, Routes } from "react-router-dom";
import {
  BriefcaseBusiness,
  Award,
  BadgeCheck,
  Check,
  CodeXml,
  LayoutDashboard,
  ListChecks,
  Menu,
  Plus,
  Receipt,
  Save,
  Search,
  Sparkles,
  Star,
  UserRound,
  Wallet as WalletIcon,
} from "lucide-react";
import "./App.css";

import Auth from "./Auth"; //Imports the authentication page (Login and Registration) into App.jsx. [by-23101024]
import LandingPage from "./LandingPage";


import EmployerApp from "./features/gigs/EmployerApp"; // Feature 3: employer gig posting + AI Job Description Enhancer
import SavedSearches from "./SavedSearches";  //Importing SavedSearches.jsx content into App.jsx / ((1. in short, allows App.jsx to display your Saved Searches page when someone visits the /saved-searches route)) [by-23101024]
import GitHubPortfolio from "./GitHubPortfolio";
// 23101106-CV Builder — the sidebar link is below and the route is "/cv-builder" further down.
// MODULE 1 / FEATURE 1 (freemium): the CV Builder now lives in its own feature folder,
// together with the Student Pro gates (AI summary, Check with AI, Refine with AI, templates).
import CVBuilder from "./features/cv/CVBuilder";
import Subscription from "./features/billing/Subscription";
// MODULE 3 / FEATURE 6: two-way reviews + public Trust Score pages.
import TrustCenter from "./features/trust/TrustCenter";
import { PublicCompanyPage, PublicStudentCV } from "./features/public/PublicProfile";
import { ApplicationBoard, ExploreGigs } from "./features/applications/Applications";
import { Milestones } from "./features/milestones/Milestones";

// MODULE 3 / FEATURE 3: Import digital contract interface [23101024]
import Contracts from "./features/contracts/Contracts";
import Reviews, { TrustScoreBadge } from "./features/reviews/Reviews";

import Profile from "./features/profile/Profile";
import Ledger from "./features/ledger/Ledger";
// MODULE 3 / FEATURE 5: milestone payments land in the student's withdrawable wallet.
import Wallet from "./features/wallet/Wallet";
import Leaderboard from "./features/leaderboard/Leaderboard";
import AdminDashboard from "./features/admin/AdminDashboard";
import AccountActions from "./features/profile/AccountActions";
import Invoices from "./features/invoices/Invoices";
import Certificates from "./features/certificates/Certificates"; // [23201097]
import earningsArt from "./assets/earnings-card.svg";
import universityArt from "./assets/university-card.svg";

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
          {/* MODULE 1 / FEATURE 1: Student Pro plan, upgrade and billing. */}
          <NavLink to="/trust" className="nav-item">
            <Star size={18} /> Trust &amp; reviews
          </NavLink>
          <NavLink to="/upgrade" className="nav-item">
            <BadgeCheck size={18} /> Student Pro
            {user?.subscription?.plan === "pro" && <span className="nav-plan-tag">PRO</span>}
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
          {/* Saved Searches sidebar navigation link */}
          <NavLink to="/saved-searches" className="nav-item"> {/*Creates clickable navigation link & Specifies which page to open when clicked [by-23101024]*/}
            <Save size={18} />Saved Searches {/*Saved Searches icon/text size=18 [by-23101024] */}
          </NavLink>
          {/* MODULE 3 / FEATURE 5: released milestone payments are credited here. */}
          <NavLink to="/wallet" className="nav-item"><WalletIcon size={18} /> Wallet</NavLink>
          <NavLink to="/ledger" className="nav-item"><ListChecks size={18} /> Earnings ledger</NavLink>
          {/* 23101106-Automated Invoicing: the Tax Receipts / Earnings Ledger page. */}
          <NavLink to="/invoices" className="nav-item"><Receipt size={18} /> Invoices</NavLink>
          {/* 23101106-University Leaderboard: sidebar link to the public ranking page. */}
          <NavLink to="/leaderboard" className="nav-item"><Award size={18} /> University rankings</NavLink>
          <NavLink to="/certificates" className="nav-item"><Award size={18} /> Certificates</NavLink>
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
          <Route path="/cv-builder" element={<CVBuilder user={user} onUserUpdated={onProfileUpdated} />} />
          <Route path="/upgrade" element={<Subscription user={user} onUserUpdated={onProfileUpdated} />} />
          {/* MODULE 3 / FEATURE 6: rate the employer after a project concludes. */}
          <Route path="/trust" element={<TrustCenter user={user} />} />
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
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/ledger" element={<Ledger user={user} />} />
          {/* 23101106-Automated Invoicing: the one route serves both roles (see Invoices.jsx). */}
          <Route path="/invoices" element={<Invoices user={user} />} />
          <Route path="/certificates" element={<Certificates user={user} />} />
          {/* 23101106-University Leaderboard */}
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

  // MODULE 3 / FEATURE 6: the public CV / company pages must open in every state (signed out,
  // student, employer, admin) because a Trust Score is meant to be checked before signing up.
  const publicCampusRoutes = (
    <>
      <Route path="/campus/students/:userId" element={<PublicStudentCV />} />
      <Route path="/campus/companies/:userId" element={<PublicCompanyPage />} />
    </>
  );

  return ( // Displays the dashboard if logged in; otherwise, displays the Login and Registration page.
    <BrowserRouter>
      {user ? (
        <Routes>
          {user.role === "admin" ? <>
          {publicCampusRoutes}
            <Route path="/admin/*" element={<AdminDashboard onLogout={handleLogout} />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </> : user.role === "employer" ? <>
          {publicCampusRoutes}
            <Route path="/employer/*" element={<EmployerApp user={user} onLogout={handleLogout} onProfileUpdated={handleProfileUpdated} />} />
            <Route path="/" element={<Navigate to="/employer/dashboard" replace />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="*" element={<Navigate to="/employer/dashboard" replace />} />
          </> : <>
          {publicCampusRoutes}
            <Route path="/employer/*" element={<Navigate to="/" replace />} />
            <Route path="/*" element={<DashboardLayout user={user} onLogout={handleLogout} onProfileUpdated={handleProfileUpdated} />} />
          </>}
        </Routes>
      ) : (
        <Routes>
          {publicCampusRoutes}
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