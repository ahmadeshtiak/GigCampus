// Completion certificates [23201097].
import { useEffect, useState } from "react";
import api from "../../services/api";
import "./certificates.css";

const formatDate = (date) => new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const messageFrom = (error) => error.response?.data?.message || "Something went wrong. Try again.";

export default function Certificates({ user }) {
  const isEmployer = user?.role === "employer";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [confirmId, setConfirmId] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    api.get("/certificates")
      .then((response) => setData(response.data))
      .catch((requestError) => setError(messageFrom(requestError)));
  }, [reload]);

  const issue = async (applicationId) => {
    setBusyId(applicationId);
    setError("");
    try {
      await api.post("/certificates", { applicationId });
      setReload((value) => value + 1);
    } catch (requestError) {
      setError(messageFrom(requestError));
    } finally {
      setBusyId("");
      setConfirmId("");
    }
  };

  return (
    <div className="page certificates-page">
      <h1>Certificates</h1>
      {error && <p className="certificates-error" role="alert">{error}</p>}
      {!data && !error && <p>Loading certificates…</p>}

      {isEmployer && data?.hires.length > 0 && (
        <section>
          <h2>Hired students</h2>
          {data.hires.map((hire) => (
            <div className="certificate-hire" key={hire.applicationId}>
              <div>
                <strong>{hire.studentName}</strong>
                <span>{hire.gigTitle}</span>
                {hire.blocker && <small>{hire.blocker}</small>}
              </div>
              {confirmId === hire.applicationId ? (
                <div className="certificate-confirm">
                  <span>This cannot be undone.</span>
                  <button type="button" className="button secondary" onClick={() => setConfirmId("")}>Cancel</button>
                  <button type="button" className="button primary" disabled={Boolean(busyId)} onClick={() => issue(hire.applicationId)}>
                    {busyId ? "Issuing…" : "Confirm completion"}
                  </button>
                </div>
              ) : (
                <button type="button" className="button primary" disabled={Boolean(hire.blocker)} onClick={() => setConfirmId(hire.applicationId)}>
                  Mark completed
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {data && (
        <section>
          <h2>Issued</h2>
          {data.certificates.length === 0 && (
            <p>{isEmployer ? "No certificates issued yet." : "Your certificate appears here when an employer marks your gig completed."}</p>
          )}
          <div className="certificate-grid">
            {data.certificates.map((certificate) => (
              <figure key={certificate._id}>
                <img src={certificate.imageUrl} alt={`Completion certificate for ${certificate.studentName}, ${certificate.gigTitle}`} loading="lazy" />
                <figcaption>
                  <strong>{certificate.gigTitle}</strong>
                  <span>{isEmployer ? certificate.studentName : certificate.smeName}, {formatDate(certificate.completedAt)}</span>
                  <a href={certificate.imageUrl} target="_blank" rel="noreferrer">Open full size</a>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
