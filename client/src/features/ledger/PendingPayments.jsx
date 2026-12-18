import { useCallback, useEffect, useState } from "react";
import { Check, Clock, CreditCard, RefreshCw, Send } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import "./ledger.css";

const money = (amount, currency = "BDT") =>
  `${currency} ${Number(amount || 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
const shortDate = (value) => new Date(value).toLocaleDateString(undefined, {
  year: "numeric",
  month: "short",
  day: "numeric",
});
const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || "Could not update payments.";

export default function PendingPayments() {
  const [payments, setPayments] = useState([]);
  const [references, setReferences] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadPayments = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    try {
      const { data } = await api.post("/ledger/employer/payments/refresh");
      setPayments(data.payments);
      setError("");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.post("/ledger/employer/payments/refresh")
      .then(({ data }) => {
        if (active) setPayments(data.payments);
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const markSent = async (event, paymentId) => {
    event.preventDefault();
    setBusyId(paymentId);
    setError("");
    setNotice("");
    try {
      await api.patch(`/ledger/payments/${paymentId}/sent`, {
        paymentReference: references[paymentId] || "",
      });
      setNotice("Payment marked as sent. It will be finalized after the student confirms receipt.");
      await loadPayments();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusyId("");
    }
  };

  const markPaid = async (paymentId) => {
    setBusyId(paymentId);
    setError("");
    setNotice("");
    try {
      await api.patch(`/ledger/payments/${paymentId}/complete`);
      setNotice("Payment finalized and added to the earnings ledger.");
      await loadPayments();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="page ledger-page pending-payments-page">
      <div className="page-heading pending-payments-heading">
        <div>
          <p className="eyebrow">Employer payments</p>
          <h1>Pending payments</h1>
          <p className="pending-payments-intro">
            Review approved task payments and completed monthly periods. Pay outside GigCampus, then record confirmation here.
          </p>
        </div>
        <button type="button" className="pending-payments-refresh" onClick={() => loadPayments(true)} disabled={refreshing}>
          <RefreshCw size={15} className={refreshing ? "pending-payments-spin" : ""} />
          {refreshing ? "Updating" : "Refresh"}
        </button>
      </div>
      {error && <p className="ledger-message error" role="alert">{error}</p>}
      {notice && <p className="ledger-message success" role="status">{notice}</p>}
      {loading ? <div className="ledger-empty">Loading payment obligations…</div>
        : payments.length === 0 ? (
          <div className="ledger-empty"><CreditCard size={24} /><p>No pending payments. Monthly obligations appear after each full billing month.</p></div>
        ) : (
          <div className="pending-payment-list">
            {payments.map((payment) => {
              const student = payment.studentId || {};
              const payout = student.profile?.payoutDetails || {};
              const workTitle = payment.milestoneId?.title || payment.gigId?.title || "Work";
              return (
                <article className="pending-payment-card" key={payment._id}>
                  <header>
                    <div><p className="eyebrow">{payment.type === "monthly" ? "Monthly payment" : "Approved task"}</p><h2>{workTitle}</h2></div>
                    <span className={`pending-payment-status status-${payment.status.toLowerCase().replaceAll(" ", "-")}`}>{payment.status}</span>
                  </header>
                  <p className="pending-payment-meta">Student: <strong>{student.name || "Student"}</strong> · {payment.gigId?.title}</p>
                  {payment.type === "monthly" && (
                    <p className="pending-payment-meta"><Clock size={14} /> Billing period: {shortDate(payment.periodStart)} – {shortDate(payment.periodEnd)}</p>
                  )}
                  <div className="pending-payment-total">{money(payment.amount, payment.currency)}</div>
                  {payment.status === "Pending" ? (
                    <>
                      <div className="payout-details">
                        <strong>Payout details supplied by student</strong>
                        {payout.provider ? (
                          <span>{payout.method === "mobile_wallet" ? "Mobile wallet" : "Bank"} · {payout.provider} · {payout.accountHolder} · {payout.accountNumber}{payout.routingNumber ? ` · Routing ${payout.routingNumber}` : ""}</span>
                        ) : <span>Student has not added payout details. Ask them to update their profile before sending payment.</span>}
                      </div>
                      <form className="pending-payment-send" onSubmit={(event) => markSent(event, payment._id)}>
                        <label>Transfer reference
                          <input
                            value={references[payment._id] || ""}
                            onChange={(event) => setReferences((current) => ({ ...current, [payment._id]: event.target.value }))}
                            minLength={3}
                            maxLength={120}
                            required
                          />
                        </label>
                        <button className="button primary" type="submit" disabled={!payout.accountNumber || busyId === payment._id}>
                          <Send size={14} /> {busyId === payment._id ? "Saving…" : "Mark payment sent"}
                        </button>
                      </form>
                    </>
                  ) : payment.status === "Sent" ? (
                    <p className="pending-payment-message">Transfer reference: <strong>{payment.paymentReference}</strong>. Waiting for the student to confirm receipt.</p>
                  ) : (
                    <div className="pending-payment-confirm">
                      <p><Check size={15} /> Student confirmed receipt. Finalizing will add this payment to the student ledger and create its receipt.</p>
                      <button className="button primary" type="button" onClick={() => markPaid(payment._id)} disabled={busyId === payment._id}>
                        {busyId === payment._id ? "Finalizing…" : "Confirm and mark paid"}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      <p className="pending-payments-ledger-link"><Link to="/employer/ledger">View finalized receipts and payment ledger</Link></p>
    </div>
  );
}
