// Authenticity report for a submitted file [23201097].
import { useEffect, useState } from "react";
import api from "../../services/api";
import "./scans.css";

export default function ScanReport({ milestone, isEmployer }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const uploadedAt = milestone.submittedFile?.uploadedAt;

  useEffect(() => {
    if (!uploadedAt) return undefined;
    let active = true;
    let timer;
    let attempts = 0;
    const load = () => api.get(`/scans/milestones/${milestone._id}`)
      .then(({ data }) => {
        if (!active) return;
        setReport(data);
        setError("");
        // A new scan record can take a moment to appear after upload.
        const waiting = data.enabled && (data.scan?.status === "Pending" || !data.scan);
        if (waiting && attempts++ < 40) timer = setTimeout(load, data.scan ? 8000 : 2000 * attempts);
      })
      .catch(() => active && setError("The scan report could not be loaded."));
    load();
    return () => { active = false; clearTimeout(timer); };
  }, [milestone._id, uploadedAt, reload]);

  const rescan = async () => {
    setError("");
    try {
      await api.post(`/scans/milestones/${milestone._id}`);
      setReload((value) => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The scan could not be started.");
    }
  };

  if (!uploadedAt || (!error && !report?.enabled && !report?.scan)) return null;
  const scan = report?.scan;

  return (
    <section className="scan-report" aria-live="polite">
      <h4>Authenticity scan{scan?.sandbox && " (sandbox, results are not real)"}</h4>
      {error && <p role="alert">{error}</p>}
      {scan?.status === "Pending" && <p>Scanning the submitted file…</p>}
      {scan?.status === "Completed" && (
        <>
          <dl>
            <div><dt>Matching text</dt><dd>{scan.similarity}%</dd></div>
            <div><dt>AI-written</dt><dd>{!scan.aiChecked ? "Not checked" : scan.aiPercent === null ? "Flagged" : `${scan.aiPercent}%`}</dd></div>
          </dl>
          {scan.sources.length > 0 && (
            <ul>
              {scan.sources.map((source, index) => (
                <li key={index}>
                  {/^https?:\/\//.test(source.url || "")
                    ? <a href={source.url} target="_blank" rel="noreferrer">{source.title || source.url}</a>
                    : source.title}
                  {source.matchedWords ? ` (${source.matchedWords} words)` : ""}
                </li>
              ))}
            </ul>
          )}
          <p className="scan-note">Automated scores can be wrong. Read the work before deciding.</p>
        </>
      )}
      {scan?.message && <p>{scan.message}</p>}
      {isEmployer && report?.enabled && scan?.status !== "Completed" && scan?.status !== "Skipped" && (
        <button type="button" className="button secondary" onClick={rescan}>Scan again</button>
      )}
    </section>
  );
}
