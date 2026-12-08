import { useCallback, useEffect, useState } from "react";
import { Check, Clock, Download, FileText, Plus, RefreshCw, Upload, X } from "lucide-react";
import api from "../../services/api";
import "./milestones.css";

const STATUSES = ["Pending", "Submitted", "Approved", "Revision Requested"];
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

export function Milestones({ user }) {
  const [milestones, setMilestones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedMilestone, setSelectedMilestone] = useState(null);
  const [formData, setFormData] = useState({
    applicationId: "",
    title: "",
    description: "",
    dueDate: "",
  });
  const [uploadFile, setUploadFile] = useState(null);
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
      const { data } = await api.get(endpoint);
      setMilestones(data.milestones);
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
    api.get(endpoint)
      .then(({ data }) => {
        if (!active) return;
        setMilestones(data.milestones);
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
      setFormData({ applicationId: "", title: "", description: "", dueDate: "" });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusyId("");
    }
  };

  const handleFileUpload = async (milestoneId) => {
    if (!uploadFile) return;
    setUploadingId(milestoneId);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      const { data } = await api.post(`/milestones/${milestoneId}/upload`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setMilestones((current) => current.map((m) => m._id === milestoneId ? data.milestone : m));
      setUploadFile(null);
      setSelectedMilestone(null);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setUploadingId("");
    }
  };

  const handleUpdateStatus = async (milestoneId) => {
    setBusyId(milestoneId);
    setError("");
    try {
      const { data } = await api.patch(`/milestones/${milestoneId}/status`, reviewData);
      setMilestones((current) => current.map((m) => m._id === milestoneId ? data.milestone : m));
      setSelectedMilestone(null);
      setReviewData({ status: "", employerFeedback: "" });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusyId("");
    }
  };

  const hiredApplications = milestones
    .filter((m) => m.applicationId?.status === "Hired")
    .map((m) => ({ _id: m.applicationId._id, gig: m.gigId, student: m.studentId }))
    .filter((app, index, self) => index === self.findIndex((a) => a._id === app._id));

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
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                  required
                />
              </label>
            </div>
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
          {milestones.map((milestone) => (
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
                  <a
                    href={milestone.submittedFile.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="milestone-download-link"
                  >
                    <Download size={14} /> {milestone.submittedFile.originalFilename}
                  </a>
                )}
              </div>
              {milestone.employerFeedback && (
                <div className="milestone-feedback">
                  <strong>Feedback:</strong> {milestone.employerFeedback}
                </div>
              )}
              <div className="milestone-card-actions">
                {!isEmployer && milestone.status === "Pending" && (
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => setSelectedMilestone(milestone._id)}
                  >
                    <Upload size={14} /> Upload file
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
                {isEmployer && milestone.status === "Revision Requested" && (
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => {
                      setSelectedMilestone(milestone._id);
                      setReviewData({ status: "Approved", employerFeedback: milestone.employerFeedback || "" });
                    }}
                  >
                    <Check size={14} /> Update review
                  </button>
                )}
              </div>
              {selectedMilestone === milestone._id && !isEmployer && (
                <div className="milestone-upload-form">
                  <label className="full-width">Select file (PDF, ZIP, DOCX, images up to 10MB)
                    <input
                      type="file"
                      accept=".pdf,.zip,.docx,.doc,.jpg,.jpeg,.png,.gif"
                      onChange={(e) => setUploadFile(e.target.files[0])}
                    />
                  </label>
                  <div className="milestone-form-actions">
                    <button type="button" className="button secondary" onClick={() => setSelectedMilestone(null)}>Cancel</button>
                    <button
                      type="button"
                      className="button primary"
                      onClick={() => handleFileUpload(milestone._id)}
                      disabled={!uploadFile || uploadingId === milestone._id}
                    >
                      {uploadingId === milestone._id ? "Uploading..." : "Submit"}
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
          ))}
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
