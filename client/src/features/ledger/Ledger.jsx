// 23101106-Automated Invoicing — the Earnings Ledger page (MODULE 3 / FEATURE 7).
// Same dual-role idea as Invoices.jsx: the employer sees "Payment receipts", the student sees
// "Earnings ledger". The receipt dialog at the bottom is the printable receipt; it uses
// window.print() instead of a server-generated PDF (that PDF lives in Invoices.jsx).
import { useEffect, useState } from "react";
import { Check, Download, FileText } from "lucide-react";
import api from "../../services/api";
import "./ledger.css";

const money = (amount, currency = "BDT") => `${currency} ${Number(amount || 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
const date = (value) => new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

export default function Ledger({ user }) {
  const [entries, setEntries] = useState([]);
  const [payments, setPayments] = useState([]);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [dispute, setDispute] = useState(null);
  const [disputeForm, setDisputeForm] = useState({ subject: "", details: "" });
  const [notice, setNotice] = useState("");
  const [confirmingId, setConfirmingId] = useState("");
  const isEmployer = user?.role === "employer";

  // 23101106-Automated Invoicing: loads the ledger rows (and, for a student, the payments that
  // are still waiting for the student's "Confirm receipt" click).
  useEffect(() => {
    Promise.all([
      api.get(isEmployer ? "/ledger/employer" : "/ledger/student"),
      isEmployer ? Promise.resolve({ data: { payments: [] } }) : api.get("/ledger/student/payments"),
    ])
      .then(([ledgerResponse, paymentResponse]) => {
        setEntries(ledgerResponse.data.entries);
        setPayments(paymentResponse.data.payments);
      })
      .catch((requestError) => setError(requestError.response?.data?.message || "Could not load the earnings ledger."));
  }, [isEmployer]);

  const confirmPayment = async (paymentId) => {
    setConfirmingId(paymentId);
    setError("");
    setNotice("");
    try {
      await api.patch(`/ledger/payments/${paymentId}/confirm`);
      setPayments((current) => current.map((payment) =>
        payment._id === paymentId
          ? { ...payment, status: "Student Confirmed", studentConfirmedAt: new Date().toISOString() }
          : payment
      ));
      setNotice("Receipt confirmed. The employer can now finalize this payment.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not confirm payment receipt.");
    } finally {
      setConfirmingId("");
    }
  };

  const reportDispute = async (event) => {
    event.preventDefault();
    try {
      await api.post("/admin/disputes", { ...disputeForm, ledgerEntryId: dispute });
      setDispute(null);
      setDisputeForm({ subject: "", details: "" });
      setNotice("Dispute submitted for manual review.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not submit the dispute.");
    }
  };

  return (
    <div className="page ledger-page">
      <div className="page-heading">
        <div><p className="eyebrow">{isEmployer ? "Business records" : "Student earnings"}</p><h1>{isEmployer ? "Payment receipts" : "Earnings ledger"}</h1></div>
      </div>
      <p className="ledger-intro">{isEmployer
        ? "Record a released payment against an approved milestone. Downloadable B2B receipts include the payment reference and business details."
        : "A finalized record of payments released for your completed milestone work."}</p>
      {error && <p className="ledger-message error" role="alert">{error}</p>}
      {notice && <p className="ledger-message success" role="status">{notice}</p>}
      {!isEmployer && payments.some((payment) => payment.status !== "Paid") && (
        <section className="student-payment-panel">
          <h2>Payments awaiting confirmation</h2>
          <p>Confirm only after the funds arrive in your bank or mobile wallet. Confirmed payments are finalized by the employer and added to this ledger.</p>
          {payments.filter((payment) => payment.status !== "Paid").map((payment) => (
            <article className="student-payment-row" key={payment._id}>
              <div>
                <strong>{payment.milestoneId?.title || payment.gigId?.title || "Monthly payment"}</strong>
                <span>{payment.type === "monthly"
                  ? `${date(payment.periodStart)} – ${date(payment.periodEnd)}`
                  : payment.gigId?.title}</span>
                <span>{money(payment.amount, payment.currency)} · {payment.status}</span>
                {payment.paymentReference && <small>Transfer reference: {payment.paymentReference}</small>}
              </div>
              {payment.status === "Sent" && (
                <button className="button primary" type="button" onClick={() => confirmPayment(payment._id)} disabled={confirmingId === payment._id}>
                  <Check size={14} /> {confirmingId === payment._id ? "Confirming…" : "Confirm receipt"}
                </button>
              )}
              {payment.status === "Student Confirmed" && <span className="student-payment-confirmed">Waiting for employer finalization</span>}
            </article>
          ))}
        </section>
      )}
      {entries.length === 0 ? <div className="ledger-empty"><FileText size={25} /><p>No released payments yet.</p></div>
        // 23101106-Automated Invoicing: the ledger table. "Record" opens the receipt dialog.
        : <div className="ledger-table-wrap"><table className="ledger-table">
          <thead><tr><th>Receipt</th><th>Gig / work</th><th>{isEmployer ? "Student" : "Released by"}</th><th>Date</th><th>Amount</th><th>Record</th></tr></thead>
          <tbody>{entries.map((entry) => (
            <tr key={entry._id}>
              <td>{entry.receiptNumber}</td>
              <td>{entry.description}</td>
              <td>{isEmployer ? entry.studentId?.name : entry.receiptSnapshot?.sellerName}</td>
              <td>{date(entry.releasedAt)}</td>
              <td className="ledger-amount">{money(entry.amount, entry.currency)}</td>
              <td><button className="ledger-link" onClick={() => setSelected(entry)}><Download size={15} /> Receipt</button>
                <button className="ledger-link ledger-dispute" onClick={() => setDispute(entry._id)}>Report issue</button>
              </td>
            </tr>
          ))}</tbody>
        </table></div>}

      {dispute && <div className="ledger-dialog-backdrop" role="presentation" onClick={(event) => event.target === event.currentTarget && setDispute(null)}>
        <form className="ledger-dialog" onSubmit={reportDispute}>
          <h2>Report a payment issue</h2>
          <label>Subject<input value={disputeForm.subject} onChange={(event) => setDisputeForm({ ...disputeForm, subject: event.target.value })} required minLength="3" /></label>
          <label>Details<textarea value={disputeForm.details} onChange={(event) => setDisputeForm({ ...disputeForm, details: event.target.value })} required minLength="10" rows="4" /></label>
          <div className="ledger-dialog-actions"><button type="button" className="button secondary" onClick={() => setDispute(null)}>Cancel</button><button type="submit" className="button primary">Submit dispute</button></div>
        </form>
      </div>}

      {/* 23101106-Automated Invoicing: the printable receipt. Every <dt>/<dd> pair is one line
          on the receipt — add a pair here to show a new field. */}
      {selected && <div className="ledger-dialog-backdrop receipt-backdrop" role="presentation">
        <div className="ledger-dialog receipt-document">
          <div className="receipt-head"><div><p className="eyebrow">GigCampus · Payment receipt</p><h2>{selected.receiptNumber}</h2></div><button className="button secondary receipt-print-button" onClick={() => window.print()}><Download size={15} /> Download / Print</button></div>
          <p>Issued: {date(selected.releasedAt)}</p>
          <dl><dt>Supplier</dt><dd>{selected.receiptSnapshot?.sellerName}</dd>
            {selected.receiptSnapshot?.sellerAddress && <><dt>Supplier address</dt><dd>{selected.receiptSnapshot.sellerAddress}</dd></>}
            {selected.receiptSnapshot?.sellerTaxId && <><dt>Supplier BIN / tax ID</dt><dd>{selected.receiptSnapshot.sellerTaxId}</dd></>}
            <dt>Customer</dt><dd>{selected.receiptSnapshot?.buyerName}</dd>
            {selected.receiptSnapshot?.buyerAddress && <><dt>Customer address</dt><dd>{selected.receiptSnapshot.buyerAddress}</dd></>}
            {selected.receiptSnapshot?.buyerTaxId && <><dt>Customer BIN / tax ID</dt><dd>{selected.receiptSnapshot.buyerTaxId}</dd></>}
            <dt>Work</dt><dd>{selected.description}</dd>
            <dt>Payment reference</dt><dd>{selected.paymentReference}</dd>
            <dt>Payment released</dt><dd>{date(selected.releasedAt)}</dd>
          </dl>
          <div className="receipt-total"><span>Total paid</span><strong>{money(selected.amount, selected.currency)}</strong></div>
          <p className="receipt-disclaimer">This receipt records a payment release reported by the employer. It is not a substitute for jurisdiction-specific tax advice or a statutory VAT invoice; confirm tax treatment and required fields with your accountant.</p>
          <button type="button" className="button secondary receipt-close" onClick={() => setSelected(null)}>Close</button>
        </div>
      </div>}
    </div>
  );
}
