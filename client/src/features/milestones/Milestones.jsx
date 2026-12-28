import { useCallback, useEffect, useState } from "react";
import { Check, Clock, Download, FileText, ListChecks, Plus, RefreshCw, Upload, X, Receipt, ExternalLink } from "lucide-react";
import api from "../../services/api";
import { Link, useLocation } from "react-router-dom";
import "./milestones.css";
import ScanReport from "../scans/ScanReport"; // [23201097]

const STATUS_COLORS = {
  "Pending": "#5366da",
  "Submitted": "#b67713",
  "Approved": "#15803d",
  "Revision Requested": "#bd4d4d",
};

const formatDate = (date) => new Date(date).toLocaleDateString(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const formatDateTime = (date) => new Date(date).toLocaleString(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || "Something went wrong. Please try again.";

const money = (amount, currency = "BDT") => `${currency} ${Number(amount || 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;

// MODULE 3 / FEATURE 5: turns the approval response into one line the reviewer can read.
function describeRelease(data) {
  if (data.paymentReleaseError) {
    return { tone: "warn", text: `Milestone approved, but the automatic payment could not be released: ${data.paymentReleaseError}` };
  }
  if (!data.payment) return null;

  const currency = data.payment.currency || "BDT";

  if (data.walletCredit?.credited) {
    const { gross, commission, net } = data.walletCredit;
    return {
      tone: "success",
      text: `Approved. ${money(gross, currency)} released automatically — ${money(commission, currency)} platform commission, ${money(net, currency)} credited to the student's wallet.`,
    };
  }
  if (data.payment.status === "Paid") {
    return { tone: "success", text: `Approved. ${money(data.payment.amount, currency)} was already released for this stage.` };
  }
  if (data.payment.status === "Processing") {
    return {
      tone: "warn",
      text: `Approved. The gateway is confirming ${money(data.payment.amount, currency)}; the wallet is credited once it succeeds.`,
    };
  }

  return { tone: "warn", text: `Approved. Payment is ${data.payment.status.toLowerCase()} and needs attention on the payments page.` };
}

export function Milestones({ user }) {
  const location = useLocation();
  const selectedApplicationId = location.state?.applicationId || "";
  const [minimumDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [milestones, setMilestones] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paidMilestoneIds, setPaidMilestoneIds] = useState([]);
  // MODULE 3 / FEATURE 5: result of the automatic release that runs on approval.
  const [releaseNotice, setReleaseNotice] = useState(null);
  const [hiredApplications, setHiredApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(Boolean(selectedApplicationId));
  const [selectedMilestone, setSelectedMilestone] = useState(null);
  const [formData, setFormData] = useState({
    applicationId: selectedApplicationId,
    title: "",
    description: "",
    dueDate: "",
    paymentAmount: "",
    subtasks: [{ title: "", description: "", dueDate: "" }],
  });
  const [uploadFile, setUploadFile] = useState(null);
  const [submissionNote, setSubmissionNote] = useState("");
  const [uploadingId, setUploadingId] = useState("");
  const [reviewData, setReviewData] = useState({
    status: "",
    employerFeedback: "",
  });
  const [busyId, setBusyId] = useState("");

  const isEmployer = user?.role === "employer";

  const loadMilestones = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    try {
      const endpoint = isEmployer ? "/milestones/employer" : "/milestones/student";
      const paymentEndpoint = isEmployer ? "/ledger/employer/payments" : "/ledger/student/payments";
      const requests = [
        api.get(endpoint),
        api.get(paymentEndpoint),
      ];
      if (isEmployer) requests.push(api.get("/applications/employer"), api.get("/ledger/employer"));
      const responses = await Promise.all(requests);
      setMilestones(responses[0].data.milestones);
      setPayments(responses[1].data.payments);
      if (isEmployer) {
        setHiredApplications(responses[2].data.applications
          .filter((application) => application.status === "Hired")
          .map((application) => ({
            _id: application._id,
            gig: application.gigId,
            student: application.studentId,
          })));
        setPaidMilestoneIds(responses[3].data.entries
          .map((entry) => String(entry.milestoneId?._id || entry.milestoneId))
          .filter(Boolean));
      }
      setError("");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isEmployer]);

  useEffect(() => {
    let active = true;
    const endpoint = isEmployer ? "/milestones/employer" : "/milestones/student";
    const paymentEndpoint = isEmployer ? "/ledger/employer/payments" : "/ledger/student/payments";
    const requests = [api.get(endpoint), api.get(paymentEndpoint)];
    if (isEmployer) requests.push(api.get("/applications/employer"), api.get("/ledger/employer"));
    Promise.all(requests)
      .then((responses) => {
        if (!active) return;
        setMilestones(responses[0].data.milestones);
        setPayments(responses[1].data.payments);
        if (isEmployer) {
          setHiredApplications(responses[2].data.applications
            .filter((application) => application.status === "Hired")
            .map((application) => ({
              _id: application._id,
              gig: application.gigId,
              student: application.studentId,
            })));
          setPaidMilestoneIds(responses[3].data.entries
            .map((entry) => String(entry.milestoneId?._id || entry.milestoneId))
            .filter(Boolean));
        }
        setError("");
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
  }, [isEmployer]);

  const handleCreateMilestone = async (e) => {
    e.preventDefault();
    setBusyId("create");
    setError("");
    try {
      const { data } = await api.post("/milestones", formData);
      setMilestones((current) => [data.milestone, ...current]);
      setShowCreateForm(false);
      setFormData({
        applicationId: "",
        title: "",
        description: "",
        dueDate: "",
        paymentAmount: "",
        subtasks: [{ title: "", description: "", dueDate: "" }],
      });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusyId("");
    }
  };

  const handleFileUpload = async (milestoneId) => {
    setUploadingId(milestoneId);
    setError("");
    try {
      const formData = new FormData();
      if (uploadFile) formData.append("file", uploadFile);
      formData.append("submissionNote", submissionNote);
      const { data } = await api.post(`/milestones/${milestoneId}/upload`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setMilestones((current) => current.map((m) => m._id === milestoneId ? data.milestone : m));
      setUploadFile(null);
      setSubmissionNote("");
      setSelectedMilestone(null);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setUploadingId("");
    }
  };

  const handleFileDownload = async (milestone) => {
    setError("");
    try {
      const { data } = await api.get(`/milestones/${milestone._id}/file`, { responseType: "blob" });
      const objectUrl = window.URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = milestone.submittedFile.originalFilename || "assignment-deliverable";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  const handleUpdateStatus = async (milestoneId) => {
    setBusyId(milestoneId);
    setError("");
    try {
      const { data } = await api.patch(`/milestones/${milestoneId}/status`, reviewData);
      setMilestones((current) => current.map((m) => m._id === milestoneId ? data.milestone : m));
      if (reviewData.status === "Approved") {
        const { data: paymentData } = await api.get("/ledger/employer/payments");
        setPayments(paymentData.payments);

        // MODULE 3 / FEATURE 5: the stage payment is released automatically on approval.
        setReleaseNotice(describeRelease(data));
      }
      setSelectedMilestone(null);
      setReviewData({ status: "", employerFeedback: "" });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusyId("");
    }
  };

  const handleSubtaskToggle = async (milestone, subtask, completed) => {
    setBusyId(subtask._id);
    setError("");
    try {
      const { data } = await api.patch(
        `/milestones/${milestone._id}/subtasks/${subtask._id}`,
        { completed }
      );
      setMilestones((current) => current.map((item) => item._id === milestone._id ? data.milestone : item));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusyId("");
    }
  };

  const updateFormSubtask = (index, field, value) => {
    setFormData((current) => ({
      ...current,
      subtasks: current.subtasks.map((subtask, subtaskIndex) =>
        subtaskIndex === index ? { ...subtask, [field]: value } : subtask
      ),
    }));
  };

  return (
    <div className="page milestones-page">
      <div className="page-heading milestones-heading">
        <div>
          <p className="eyebrow">Project tracking</p>
          <h1>{isEmployer ? "Milestones" : "My Milestones"}</h1>
          <p className="milestones-subtitle">
            {isEmployer ? "Track project progress and review deliverables." : "View your assignments and submit work."}
          </p>
        </div>
        {isEmployer && (
          <button
            type="button"
            className="milestones-refresh"
            onClick={() => loadMilestones(true)}
            disabled={refreshing}
          >
            <RefreshCw size={16} className={refreshing ? "milestones-spin" : ""} />
            {refreshing ? "Updating" : "Refresh"}
          </button>
        )}
      </div>

      {error && (
        <div className="milestone-alert" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => loadMilestones(true)}>Try again</button>
        </div>
      )}

      {/* MODULE 3 / FEATURE 5: what the automatic release did with this approval. */}
      {releaseNotice && (
        <div className={`milestone-release-notice is-${releaseNotice.tone}`} role="status">
          <span>{releaseNotice.text}</span>
          <button type="button" onClick={() => setReleaseNotice(null)} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}

      {isEmployer && showCreateForm && (
        <div className="milestone-form-card">
          <div className="milestone-form-header">
            <h2>Create new milestone</h2>
            <button type="button" onClick={() => setShowCreateForm(false)}><X size={18} /></button>
          </div>
          <form onSubmit={handleCreateMilestone} className="milestone-form">
            <div className="form-grid">
              <label className="full-width">Application
                <select
                  value={formData.applicationId}
                  onChange={(e) => setFormData({ ...formData, applicationId: e.target.value })}
                  required
                >
                  <option value="">Select hired student</option>
                  {hiredApplications.map((app) => (
                    <option key={app._id} value={app._id}>
                      {app.student?.name} - {app.gig?.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="full-width">Title
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., Draft 1, Final Code"
                  required
                />
              </label>
              <label className="full-width">Description
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe what needs to be delivered..."
                  required
                />
              </label>
              <label>Due date
                <input
                  type="date"
                  min={minimumDueDate}
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                  required
                />
              </label>
              <label>Payment amount ({hiredApplications.find((app) => app._id === formData.applicationId)?.gig?.currency || "BDT"})
                <input
                  type="number"
                  min="0"
                  max="100000000"
                  step="0.01"
                  value={formData.paymentAmount}
                  onChange={(e) => setFormData({ ...formData, paymentAmount: e.target.value })}
                  required
                />
              </label>
            </div>
            <section className="milestone-subtask-editor">
              <div className="milestone-subtask-editor-head">
                <div><h3>Subtasks</h3><p>Students complete these before submitting the stage.</p></div>
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setFormData((current) => ({
                    ...current,
                    subtasks: [...current.subtasks, { title: "", description: "", dueDate: "" }],
                  }))}
                  disabled={formData.subtasks.length >= 20}
                ><Plus size={14} /> Add subtask</button>
              </div>
              {formData.subtasks.map((subtask, index) => (
                <div className="milestone-subtask-edit-row" key={`subtask-${index}`}>
                  <label>Subtask {index + 1}
                    <input
                      value={subtask.title}
                      maxLength={120}
                      onChange={(e) => updateFormSubtask(index, "title", e.target.value)}
                      placeholder="e.g., Create the wireframes"
                      required
                    />
                  </label>
                  <label>Details
                    <input
                      value={subtask.description}
                      maxLength={500}
                      onChange={(e) => updateFormSubtask(index, "description", e.target.value)}
                      placeholder="Optional instructions"
                    />
                  </label>
                  <label>Deadline (optional)
                    <input
                      type="date"
                      value={subtask.dueDate}
                      max={formData.dueDate || undefined}
                      onChange={(e) => updateFormSubtask(index, "dueDate", e.target.value)}
                    />
                  </label>
                  {formData.subtasks.length > 1 && (
                    <button
                      type="button"
                      className="milestone-remove-subtask"
                      aria-label={`Remove subtask ${index + 1}`}
                      onClick={() => setFormData((current) => ({
                        ...current,
                        subtasks: current.subtasks.filter((_, subtaskIndex) => subtaskIndex !== index),
                      }))}
                    ><X size={15} /></button>
                  )}
                </div>
              ))}
            </section>
            <div className="milestone-form-actions">
              <button type="button" className="button secondary" onClick={() => setShowCreateForm(false)}>Cancel</button>
              <button type="submit" className="button primary" disabled={busyId === "create"}>
                {busyId === "create" ? "Creating..." : "Create milestone"}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="milestone-board-message">Loading milestones…</div>
      ) : milestones.length === 0 ? (
        <div className="milestone-empty">
          <span className="milestone-empty-icon"><FileText size={24} /></span>
          <h2>No milestones yet</h2>
          <p>{isEmployer ? "Create milestones for hired students to track project progress." : "Your assigned milestones will appear here."}</p>
        </div>
      ) : (
        <div className="milestone-list">
          {milestones.map((milestone) => {
            // MODULE 3 / FEATURE 5: a stage can be paid from the contract schedule even when
            // the milestone itself carries no amount, so look the payment up first.
            const milestonePayment = payments.find((item) =>
              item.type === "milestone" &&
              String(item.milestoneId?._id || item.milestoneId) === milestone._id
            );
            const payableAmount = milestone.paymentAmount > 0
              ? milestone.paymentAmount
              : milestonePayment?.amount || 0;

            return (
            <article className="milestone-card" key={milestone._id}>
              <div className="milestone-card-header">
                <div>
                  <h3>{milestone.title}</h3>
                  <p className="milestone-card-meta">
                    {isEmployer ? (
                      <>Student: {milestone.studentId?.name}</>
                    ) : (
                      <>Employer: {milestone.employerId?.name}</>
                    )}
                  </p>
                  <p className="milestone-card-meta">{milestone.gigId?.title}</p>
                </div>
                <span
                  className="milestone-status-badge"
                  style={{ "--status-color": STATUS_COLORS[milestone.status] }}
                >
                  {milestone.status}
                </span>
              </div>
              <p className="milestone-description">{milestone.description}</p>
              {milestone.subtasks?.length > 0 && (
                <section className="milestone-subtasks">
                  <h4><ListChecks size={15} /> Subtasks</h4>
                  {milestone.subtasks.map((subtask) => (
                    <label className={`milestone-subtask${subtask.completedAt ? " is-complete" : ""}`} key={subtask._id}>
                      {!isEmployer && ["Pending", "Revision Requested"].includes(milestone.status) ? (
                        <input
                          type="checkbox"
                          checked={Boolean(subtask.completedAt)}
                          disabled={Boolean(busyId)}
                          onChange={(event) => handleSubtaskToggle(milestone, subtask, event.target.checked)}
                        />
                      ) : <span className="milestone-subtask-check">{subtask.completedAt ? <Check size={13} /> : "•"}</span>}
                      <span><strong>{subtask.title}</strong>{subtask.description && <small>{subtask.description}</small>}{subtask.dueDate && <small>Due {formatDate(subtask.dueDate)}</small>}</span>
                    </label>
                  ))}
                </section>
              )}
              {payableAmount > 0 && (
                <div className="milestone-payment-summary">
                  <span>Stage payment</span>
                  <strong>{milestone.gigId?.currency || "BDT"} {Number(payableAmount).toLocaleString()}</strong>
                  {(() => {
                    const payment = milestonePayment;
                    const paymentStatus = payment?.status ||
                      (paidMilestoneIds.includes(milestone._id) ? "Paid" :
                        (milestone.status === "Approved" ? "Payment pending" : "Due after approval"));
                    return (
                      <>
                        <span className={`milestone-payment-status${paymentStatus === "Paid" ? " is-paid" : ""}`}>
                          {paymentStatus}
                        </span>
                        {/* MODULE 3 / FEATURE 5: what actually reached the student's wallet. */}
                        {payment?.status === "Paid" && typeof payment.netAmount === "number" && (
                          <small className="milestone-wallet-credit">
                            {money(payment.netAmount, payment.currency)} to wallet
                            {typeof payment.commissionAmount === "number" && payment.commissionAmount > 0
                              ? ` · ${money(payment.commissionAmount, payment.currency)} commission`
                              : ""}
                          </small>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}
              {milestone.submissionNote && (
                <div className="milestone-submission-note"><strong>Student submission:</strong> {milestone.submissionNote}</div>
              )}
              <div className="milestone-card-footer">
                <div className="milestone-dates">
                  <span className="milestone-date">
                    <Clock size={14} /> Due: {formatDate(milestone.dueDate)}
                  </span>
                  {milestone.submittedFile?.uploadedAt && (
                    <span className="milestone-date">
                      <Upload size={14} /> Submitted: {formatDateTime(milestone.submittedFile.uploadedAt)}
                    </span>
                  )}
                </div>
                {milestone.submittedFile?.fileUrl && (
                  <button type="button" className="milestone-download-link" onClick={() => handleFileDownload(milestone)}>
                    <Download size={14} /> {milestone.submittedFile.originalFilename}
                  </button>
                )}
              </div>
              <ScanReport milestone={milestone} isEmployer={isEmployer} />
              {milestone.employerFeedback && (
                <div className="milestone-feedback">
                  <strong>Feedback:</strong> {milestone.employerFeedback}
                </div>
              )}
              <div className="milestone-card-actions">
                {!isEmployer && ["Pending", "Revision Requested"].includes(milestone.status) && (
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => setSelectedMilestone(milestone._id)}
                  >
                    <Upload size={14} /> {milestone.status === "Pending" ? "Submit assignment" : "Resubmit assignment"}
                  </button>
                )}
                {isEmployer && milestone.status === "Submitted" && (
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => {
                      setSelectedMilestone(milestone._id);
                      setReviewData({ status: "Approved", employerFeedback: "" });
                    }}
                  >
                    <Check size={14} /> Review
                  </button>
                )}
                {isEmployer && milestone.status === "Approved" && milestone.paymentAmount > 0 && (
                  <Link className="button secondary" to="/invoices"><Receipt size={14} /> View invoice</Link>
                )}
                {!isEmployer && payments.some((item) =>
                  item.type === "milestone" &&
                  String(item.milestoneId?._id || item.milestoneId) === milestone._id &&
                  item.status !== "Paid"
                ) && <Link className="button secondary" to="/ledger"><Receipt size={14} /> Confirm payment</Link>}
              </div>
              {selectedMilestone === milestone._id && !isEmployer && (
                <div className="milestone-upload-form">
                  <label className="full-width">Submission note
                    <textarea value={submissionNote} onChange={(event) => setSubmissionNote(event.target.value)} maxLength={2000} rows={3} placeholder="Summarize your work or provide a handoff note" />
                  </label>
                  <label className="full-width">Attach deliverable (optional; PDF, ZIP, DOCX, images, text or code files up to 10MB)
                    <input
                      type="file"
                      accept=".pdf,.zip,.docx,.doc,.jpg,.jpeg,.png,.gif,.txt,.md,.js,.jsx,.ts,.tsx,.py,.java,.c,.h,.cpp,.cc,.hpp,.cs,.go,.rb,.php,.swift,.kt,.rs,.scala,.sql,.sh,.css,.html,.m,.r,.dart"
                      onChange={(e) => setUploadFile(e.target.files[0])}
                    />
                  </label>
                  <div className="milestone-form-actions">
                    <button type="button" className="button secondary" onClick={() => setSelectedMilestone(null)}>Cancel</button>
                    <button
                      type="button"
                      className="button primary"
                      onClick={() => handleFileUpload(milestone._id)}
                      disabled={(!uploadFile && !submissionNote.trim()) || (milestone.subtasks || []).some((subtask) => !subtask.completedAt) || uploadingId === milestone._id}
                    >
                      {uploadingId === milestone._id ? "Submitting..." : "Submit for review"}
                    </button>
                  </div>
                </div>
              )}
              {selectedMilestone === milestone._id && isEmployer && (
                <div className="milestone-review-form">
                  <div className="form-grid">
                    <label className="full-width">Status
                      <select
                        value={reviewData.status}
                        onChange={(e) => setReviewData({ ...reviewData, status: e.target.value })}
                      >
                        <option value="Approved">Approve</option>
                        <option value="Revision Requested">Request Revision</option>
                      </select>
                    </label>
                    <label className="full-width">Feedback
                      <textarea
                        value={reviewData.employerFeedback}
                        onChange={(e) => setReviewData({ ...reviewData, employerFeedback: e.target.value })}
                        placeholder="Add feedback for the student..."
                        rows={3}
                      />
                    </label>
                  </div>
                  <div className="milestone-form-actions">
                    <button type="button" className="button secondary" onClick={() => setSelectedMilestone(null)}>Cancel</button>
                    <button
                      type="button"
                      className="button primary"
                      onClick={() => handleUpdateStatus(milestone._id)}
                      disabled={busyId === milestone._id}
                    >
                      {busyId === milestone._id ? "Updating..." : "Submit review"}
                    </button>
                  </div>
                </div>
              )}
            </article>
            );
          })}
        </div>
      )}

      {isEmployer && !showCreateForm && hiredApplications.length > 0 && (
        <button
          type="button"
          className="milestone-fab"
          onClick={() => setShowCreateForm(true)}
        >
          <Plus size={20} />
        </button>
      )}
    </div>
  );
}
