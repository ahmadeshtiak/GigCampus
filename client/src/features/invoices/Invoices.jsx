// 23101106-Automated Invoicing — the Invoices page. ONE component serves both roles:
//   employer -> the "Tax Receipts" table (B2B records for the SME's accountant)
//   student  -> the "Earnings Ledger" table + the four summary cards
// The isEmployer flag below decides which endpoint is called and which columns are shown.
import { useEffect, useState } from "react";
import { Download, FileText, Receipt } from "lucide-react";
import api from "../../services/api";
import "./invoices.css";

const formatDate = (date) => new Date(date).toLocaleDateString(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const formatMoney = (amount, currency = "BDT") =>
  `${currency} ${Number(amount || 0).toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function Invoices({ user }) {
  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const isEmployer = user?.role === "employer";

  useEffect(() => {
    loadInvoices();
  }, [user]);

  // 23101106-Automated Invoicing: loads the table. The endpoint differs per role.
  const loadInvoices = async () => {
    try {
      const endpoint = isEmployer ? "/invoices/employer" : "/invoices/student/ledger";
      const { data } = await api.get(endpoint);
      setInvoices(data.invoices);
      if (!isEmployer) {
        setSummary(data.summary);
      }
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load invoices.");
    } finally {
      setLoading(false);
    }
  };

  // 23101106-Automated Invoicing: the "Download PDF" button. `responseType: "blob"` is required
  // because the server answers with a PDF file, not JSON.
  const downloadPDF = async (invoiceId, invoiceNumber) => {
    try {
      const response = await api.get(`/invoices/${invoiceId}/download`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${invoiceNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError("Failed to download PDF.");
    }
  };

  return (
    <div className="page invoices-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{isEmployer ? "Business records" : "Student earnings"}</p>
          <h1>{isEmployer ? "Tax Receipts" : "Earnings Ledger"}</h1>
        </div>
      </div>

      {error && <div className="invoices-alert error" role="alert">{error}</div>}

      {loading ? (
        <div className="invoices-loading">Loading invoices...</div>
      ) : (
        <>
          {/* 23101106-Automated Invoicing: the student's four summary cards (gross / commission / tax / net). */}
          {!isEmployer && summary && (
            <section className="invoices-summary">
              <div className="summary-card">
                <p className="summary-label">Total Gross</p>
                <p className="summary-value">{formatMoney(summary.totalGross)}</p>
              </div>
              <div className="summary-card">
                <p className="summary-label">Platform Commission</p>
                <p className="summary-value negative">-{formatMoney(summary.totalCommission)}</p>
              </div>
              {summary.totalTax > 0 && (
                <div className="summary-card">
                  <p className="summary-label">Tax</p>
                  <p className="summary-value negative">-{formatMoney(summary.totalTax)}</p>
                </div>
              )}
              <div className="summary-card highlight">
                <p className="summary-label">Net Earnings</p>
                <p className="summary-value">{formatMoney(summary.totalNet)}</p>
              </div>
            </section>
          )}

          {invoices.length === 0 ? (
            <div className="invoices-empty">
              <Receipt size={32} />
              <p>No invoices yet.</p>
              <small>{isEmployer ? "Invoices will be generated when milestones are approved." : "Complete milestone work to receive invoices."}</small>
            </div>
          ) : (
            <div className="invoices-table-wrap">
              {/* 23101106-Automated Invoicing: the invoice table. Adding a column = add a <th>
                  here and the matching <td> in the body below. */}
              <table className="invoices-table">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Date</th>
                    <th>{isEmployer ? "Student" : "Employer"}</th>
                    <th>Project</th>
                    <th>Gross</th>
                    <th>Commission</th>
                    <th>Net</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((invoice) => (
                    <tr key={invoice._id}>
                      <td className="invoice-number">{invoice.invoiceNumber}</td>
                      <td>{formatDate(invoice.paymentDate)}</td>
                      <td>
                        {isEmployer
                          ? invoice.studentId?.name
                          : invoice.employerId?.profile?.companyName || invoice.employerId?.name}
                      </td>
                      <td>{invoice.description}</td>
                      <td>{formatMoney(invoice.grossAmount, invoice.currency)}</td>
                      <td className="negative">-{formatMoney(invoice.platformCommission, invoice.currency)}</td>
                      <td className="net-amount">{formatMoney(invoice.netAmount, invoice.currency)}</td>
                      <td>
                        <span className={`status-badge ${invoice.status}`}>{invoice.status}</span>
                      </td>
                      <td>
                        <button
                          className="download-btn"
                          onClick={() => downloadPDF(invoice._id, invoice.invoiceNumber)}
                          title="Download PDF"
                        >
                          <Download size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
