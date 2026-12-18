import { useCallback, useEffect, useState } from "react";
import { Check, ExternalLink, ShieldAlert, Users } from "lucide-react";
import api from "../../services/api";
import "./admin.css";

const money = (amount, currency) => `${currency} ${Number(amount || 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;

export default function AdminDashboard({ onLogout }) {
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [overviewResponse, usersResponse, verificationResponse, disputeResponse] = await Promise.all([
        api.get("/admin/overview"),
        api.get("/admin/users"),
        api.get("/admin/verifications"),
        api.get("/admin/disputes"),
      ]);
      setOverview(overviewResponse.data);
      setUsers(usersResponse.data.users);
      setVerifications(verificationResponse.data.users);
      setDisputes(disputeResponse.data.disputes);
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load the admin workspace.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => active && load());
    return () => { active = false; };
  }, [load]);

  const toggleBan = async (user) => {
    try {
      await api.patch(`/admin/users/${user._id}/ban`, { banned: !user.isBanned });
      setUsers((current) => current.map((item) => item._id === user._id ? { ...item, isBanned: !user.isBanned } : item));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update the account status.");
    }
  };

  const review = async (user, status) => {
    const reviewNote = window.prompt(`Optional review note for ${user.name}:`) || "";
    try {
      await api.patch(`/admin/verifications/${user._id}`, { status, reviewNote });
      setVerifications((current) => current.filter((item) => item._id !== user._id));
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not review the verification.");
    }
  };

  const openDocument = async (user) => {
    try {
      const { data } = await api.get(`/admin/verifications/${user._id}/document`, { responseType: "blob" });
      const url = URL.createObjectURL(data);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not open the verification file.");
    }
  };

  const resolveDispute = async (dispute) => {
    const adminNote = window.prompt("Resolution note (required):")?.trim();
    if (!adminNote) return;
    try {
      await api.patch(`/admin/disputes/${dispute._id}/resolve`, { adminNote });
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not resolve the dispute.");
    }
  };

  const transactionCount = overview?.transactions?.reduce((sum, item) => sum + item.count, 0) || 0;
  const transactionTotals = overview?.transactions?.map((item) => money(item.amount, item._id)).join(" · ") || money(0, "BDT");

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div><span className="admin-brand-mark">G</span><strong>GigCampus Admin</strong></div>
        <button type="button" className="button secondary" onClick={onLogout}>Log out</button>
      </header>
      <main className="admin-content">
        <div className="page-heading"><div><p className="eyebrow">Platform oversight</p><h1>Admin workspace</h1></div></div>
        {error && <p className="admin-error" role="alert">{error}</p>}
        <section className="admin-metrics">
          <article><Users size={18} /><span>Accounts</span><strong>{overview?.users?.reduce((sum, item) => sum + item.count, 0) ?? "—"}</strong></article>
          <article><Check size={18} /><span>Recorded releases</span><strong>{transactionCount.toLocaleString()}</strong></article>
          <article><ShieldAlert size={18} /><span>Released totals</span><strong>{transactionTotals}</strong></article>
          <article><ShieldAlert size={18} /><span>Open disputes</span><strong>{overview?.openDisputes ?? "—"}</strong></article>
        </section>

        <section className="admin-section">
          <div className="admin-section-heading"><h2>Identity verification queue</h2><span>{verifications.length} pending</span></div>
          {verifications.length === 0 ? <p className="admin-empty">No pending identity documents.</p> : <div className="admin-list">
            {verifications.map((user) => <article className="admin-row" key={user._id}>
              <div><strong>{user.name}</strong><span>{user.role} · {user.email || user.university} · {user.verification.documentType.replaceAll("_", " ")}</span></div>
              <div className="admin-row-actions">
                <button className="admin-text-button" onClick={() => openDocument(user)}><ExternalLink size={14} /> View private file</button>
                <button className="admin-approve" onClick={() => review(user, "verified")}>Approve</button>
                <button className="admin-reject" onClick={() => review(user, "rejected")}>Reject</button>
              </div>
            </article>)}
          </div>}
        </section>

        <section className="admin-section">
          <div className="admin-section-heading"><h2>Manual dispute handling</h2><span>{disputes.length} total</span></div>
          {disputes.length === 0 ? <p className="admin-empty">No disputes reported.</p> : <div className="admin-list">
            {disputes.map((item) => <article className="admin-row admin-dispute-row" key={item._id}>
              <div><strong>{item.subject} <span className={`admin-status ${item.status}`}>{item.status}</span></strong>
                <span>Reported by {item.reportedBy?.name || "user"} · {item.ledgerEntryId?.receiptNumber || "No linked receipt"}</span>
                <p>{item.details}</p>{item.adminNote && <small>Resolution: {item.adminNote}</small>}
              </div>
              {item.status === "open" && <button className="admin-approve" onClick={() => resolveDispute(item)}>Resolve</button>}
            </article>)}
          </div>}
        </section>

        <section className="admin-section">
          <div className="admin-section-heading"><h2>Account management</h2><span>First 200 accounts</span></div>
          <div className="admin-list">
            {users.map((user) => <article className="admin-row" key={user._id}>
              <div><strong>{user.name}</strong><span>{user.email || user.phone} · {user.role}{user.university ? ` · ${user.university}` : ""}</span></div>
              <div className="admin-row-actions"><span className={`admin-status ${user.isBanned ? "banned" : "active"}`}>{user.isBanned ? "banned" : "active"}</span>
                <button className={user.isBanned ? "admin-approve" : "admin-reject"} onClick={() => toggleBan(user)}>{user.isBanned ? "Restore access" : "Ban account"}</button>
              </div>
            </article>)}
          </div>
        </section>
      </main>
    </div>
  );
}
