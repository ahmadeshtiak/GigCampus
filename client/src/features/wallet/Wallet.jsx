import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Info,
  Landmark,
  Loader2,
  Wallet as WalletIcon,
} from "lucide-react";
import api from "../../services/api";
import "./wallet.css";

// ============================================================
// MODULE 3 / FEATURE 5: student wallet.
// Shows the withdrawable balance, every released milestone payment after the platform
// commission, and lets the student request a payout to their saved bank / mobile wallet.
// ============================================================

const money = (amount, currency = "BDT") => `${currency} ${Number(amount || 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
const dateTime = (value) => (value
  ? new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
  : "—");

const TYPE_LABELS = {
  payment_credit: "Milestone payment",
  withdrawal_hold: "Withdrawal requested",
  withdrawal_paid: "Withdrawal paid",
  withdrawal_released: "Withdrawal returned",
  adjustment: "Adjustment",
};

const STATUS_LABELS = {
  Pending: "Awaiting review",
  Processing: "Being processed",
  Paid: "Paid out",
  Rejected: "Rejected",
};

const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || "Something went wrong. Please try again.";

export default function Wallet() {
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadWallet = useCallback(async () => {
    const { data } = await api.get("/wallet");
    setSummary(data);
  }, []);

  const loadTransactions = useCallback(async (nextPage) => {
    const { data } = await api.get("/wallet/transactions", { params: { page: nextPage, limit: 10 } });
    setTransactions(data.transactions || []);
    setTotalPages(data.totalPages || 1);
    setPage(data.page || 1);
  }, []);

  const loadWithdrawals = useCallback(async () => {
    const { data } = await api.get("/wallet/withdrawals");
    setWithdrawals(data.withdrawals || []);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([loadWallet(), loadTransactions(1), loadWithdrawals()])
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadWallet, loadTransactions, loadWithdrawals]);

  const goToPage = async (nextPage) => {
    try {
      await loadTransactions(nextPage);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  const submitWithdrawal = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const { data } = await api.post("/wallet/withdrawals", { amount: Number(amount) });
      setNotice(
        `Withdrawal request for ${money(data.withdrawal.amount, data.wallet?.currency)} submitted. ${money(data.wallet?.availableBalance, data.wallet?.currency)} remains available.`
      );
      setAmount("");
      await Promise.all([loadWallet(), loadTransactions(1), loadWithdrawals()]);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const wallet = summary?.wallet || { availableBalance: 0, pendingBalance: 0, currency: "BDT" };
  const rules = summary?.rules || { commissionRate: 0.1, minimumWithdrawal: 500 };
  const payout = summary?.payout || { hasPayoutDetails: false };
  const gateway = summary?.gateway || { provider: "mock", simulated: true };
  const canWithdraw = wallet.availableBalance >= rules.minimumWithdrawal;

  return (
    <div className="page wallet-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Student earnings</p>
          <h1>Wallet</h1>
          <p className="wallet-subtitle">
            Milestone payments are released automatically when an employer approves your work.
          </p>
        </div>
        <Link className="wallet-ledger-link" to="/ledger">Receipts <ArrowLeftRight size={15} /></Link>
      </div>

      {error && <div className="wallet-alert" role="alert"><span>{error}</span></div>}
      {notice && <div className="wallet-notice" role="status"><BadgeCheck size={15} /> {notice}</div>}

      {loading && !summary ? (
        <div className="wallet-empty">Loading your wallet…</div>
      ) : (
        <>
          {/* Balance */}
          <section className="wallet-balance-card">
            <div className="wallet-balance-main">
              <span className="wallet-balance-label"><WalletIcon size={15} /> Available to withdraw</span>
              <strong className="wallet-balance-value">{money(wallet.availableBalance, wallet.currency)}</strong>
              {wallet.pendingBalance > 0 && (
                <span className="wallet-balance-held">
                  {money(wallet.pendingBalance, wallet.currency)} held for withdrawals being processed
                </span>
              )}
            </div>

            <dl className="wallet-stat-grid">
              <div><dt>Total credited</dt><dd>{money(wallet.lifetimeCredited, wallet.currency)}</dd></div>
              <div><dt>Platform commission</dt><dd>{money(wallet.lifetimeCommission, wallet.currency)}</dd></div>
              <div><dt>Withdrawn</dt><dd>{money(wallet.lifetimeWithdrawn, wallet.currency)}</dd></div>
              <div><dt>Last payment</dt><dd>{dateTime(wallet.lastCreditedAt)}</dd></div>
            </dl>
          </section>

          <div className="wallet-columns">
            {/* Withdraw */}
            <section className="wallet-panel">
              <h2><ArrowDownToLine size={16} /> Withdraw funds</h2>

              {payout.hasPayoutDetails ? (
                <p className="wallet-payout-target">
                  <Landmark size={14} />
                  {payout.method === "mobile_wallet" ? "Mobile wallet" : "Bank"} · {payout.provider} · {payout.accountHolder} · ••••{payout.accountNumberLast4}
                </p>
              ) : (
                <p className="wallet-warning">
                  Add your bank or mobile wallet details in <Link to="/profile">Profile → Payout details</Link> before withdrawing.
                </p>
              )}

              <form className="wallet-withdraw-form" onSubmit={submitWithdrawal}>
                <label>
                  <span>Amount ({wallet.currency})</span>
                  <input
                    type="number"
                    min={rules.minimumWithdrawal}
                    step="1"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder={String(rules.minimumWithdrawal)}
                    disabled={!payout.hasPayoutDetails || !canWithdraw}
                  />
                </label>
                <button
                  type="submit"
                  className="wallet-primary"
                  disabled={submitting || !payout.hasPayoutDetails || !canWithdraw || !amount}
                >
                  {submitting ? <><Loader2 size={15} className="wallet-spin" /> Requesting…</> : "Request withdrawal"}
                </button>
              </form>

              <p className="wallet-hint">
                <Info size={13} /> Minimum {money(rules.minimumWithdrawal, wallet.currency)}. The money leaves your
                available balance immediately and is paid out to your saved destination.
              </p>

              <div className="wallet-commission-note">
                <strong>{Math.round(rules.commissionRate * 100)}% platform commission</strong>
                <span>
                  is deducted from each released milestone payment. The rest is credited here automatically — no
                  action needed from you.
                </span>
                {gateway.simulated && (
                  <span className="wallet-gateway-tag">Gateway: {gateway.provider} (simulated)</span>
                )}
              </div>
            </section>

            {/* Withdrawal history */}
            <section className="wallet-panel">
              <h2><ArrowUpRightIcon /> Withdrawal requests</h2>
              {withdrawals.length === 0 ? (
                <p className="wallet-hint">No withdrawal requests yet.</p>
              ) : (
                <ul className="wallet-withdrawal-list">
                  {withdrawals.map((withdrawal) => (
                    <li key={withdrawal._id}>
                      <div>
                        <strong>{money(withdrawal.amount, withdrawal.currency)}</strong>
                        <span>{withdrawal.provider} ••••{String(withdrawal.accountNumber).slice(-4)} · {dateTime(withdrawal.requestedAt)}</span>
                        {withdrawal.note && <span className="wallet-withdrawal-note">{withdrawal.note}</span>}
                      </div>
                      <span className={`wallet-status is-${withdrawal.status.toLowerCase()}`}>
                        {STATUS_LABELS[withdrawal.status] || withdrawal.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Movements */}
          <section className="wallet-panel wallet-transactions">
            <h2><ArrowLeftRight size={16} /> Wallet activity</h2>
            {transactions.length === 0 ? (
              <p className="wallet-hint">
                Nothing here yet. When an employer approves one of your milestone submissions, the payment appears here.
              </p>
            ) : (
              <>
                <div className="wallet-table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Activity</th>
                        <th>Gross</th>
                        <th>Commission</th>
                        <th>Amount</th>
                        <th>Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.map((transaction) => (
                        <tr key={transaction._id}>
                          <td>{dateTime(transaction.createdAt)}</td>
                          <td>
                            <strong>{TYPE_LABELS[transaction.type] || transaction.type}</strong>
                            <span className="wallet-row-detail">
                              {transaction.milestoneId?.title || transaction.gigId?.title || ""}
                              {transaction.reference ? ` · ${transaction.reference}` : ""}
                            </span>
                          </td>
                          <td>{typeof transaction.grossAmount === "number" ? money(transaction.grossAmount, transaction.currency) : "—"}</td>
                          <td className={transaction.commissionAmount ? "wallet-negative" : ""}>
                            {typeof transaction.commissionAmount === "number" ? `-${money(transaction.commissionAmount, transaction.currency)}` : "—"}
                          </td>
                          <td className={transaction.amount < 0 ? "wallet-negative" : transaction.amount > 0 ? "wallet-positive" : ""}>
                            {transaction.amount === 0 ? money(0, transaction.currency) : `${transaction.amount > 0 ? "+" : "-"}${money(Math.abs(transaction.amount), transaction.currency)}`}
                          </td>
                          <td>{money(transaction.balanceAfter, transaction.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="wallet-pager">
                    <button type="button" onClick={() => goToPage(page - 1)} disabled={page <= 1}>
                      <ChevronLeft size={14} /> Previous
                    </button>
                    <span>Page {page} of {totalPages}</span>
                    <button type="button" onClick={() => goToPage(page + 1)} disabled={page >= totalPages}>
                      Next <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}

// Small inline icon so the heading can reuse the arrow without another import name clash.
function ArrowUpRightIcon() {
  return <ArrowDownToLine size={16} style={{ transform: "rotate(180deg)" }} />;
}
