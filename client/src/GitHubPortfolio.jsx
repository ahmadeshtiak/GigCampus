import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, Check, CodeXml, Lock, RefreshCw, Sparkles, Trash2, X } from "lucide-react";
import api from "./services/api";
import "./githubPortfolio.css";

// ============================================================
// Freemium / M1.2: GitHub Portfolio Sync.
//   Free — up to 2 public repositories, manual refresh.
//   Pro  — unlimited repositories, auto-updating commit stats, "Verified Coder" badge.
// The server decides the policy and returns it with the profile, so the UI never guesses.
// ============================================================

export default function GitHubPortfolio() {
  const [username, setUsername] = useState("");
  const [token, setToken] = useState("");
  const [githubProfile, setGithubProfile] = useState(null);
  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const applyPayload = useCallback((payload) => {
    if (payload.githubProfile !== undefined) setGithubProfile(payload.githubProfile);
    if (payload.policy) setPolicy(payload.policy);
  }, []);

  useEffect(() => {
    const fetchGitHubProfile = async () => {
      try {
        const { data } = await api.get("/github/profile");
        applyPayload(data);
      } catch (err) {
        if (err.response?.status !== 404) {
          setError(err.response?.data?.message || "Failed to fetch GitHub profile.");
        }
      }
    };

    fetchGitHubProfile();
  }, [applyPayload]);

  const handleSync = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const { data } = await api.post("/github/sync", { username, token });
      applyPayload(data);
      setSuccess(data.message || "GitHub profile synced.");
      setUsername("");
      setToken("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to sync GitHub profile.");
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setError("");
    setSuccess("");

    try {
      const { data } = await api.post("/github/refresh");
      applyPayload(data);
      setSuccess(data.message || "Commit stats refreshed.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to refresh GitHub stats.");
    } finally {
      setRefreshing(false);
    }
  };

  const handleUnlink = async () => {
    if (!window.confirm("Are you sure you want to unlink your GitHub profile?")) {
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");
    try {
      await api.delete("/github/unlink");
      setGithubProfile(null);
      setSuccess("GitHub profile unlinked successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to unlink GitHub profile.");
    } finally {
      setLoading(false);
    }
  };

  const isPro = Boolean(policy?.pro);

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Portfolio Integration</p>
          <h1>GitHub Portfolio Sync</h1>
        </div>
        {githubProfile && (
          <button className="gh-refresh" onClick={handleRefresh} disabled={refreshing || loading}>
            <RefreshCw size={15} className={refreshing ? "spin" : ""} />
            {refreshing ? "Refreshing…" : isPro ? "Refresh stats" : "Manual refresh"}
          </button>
        )}
      </div>

      {error && (
        <div className="status error" role="alert">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      )}

      {success && (
        <div className="status success" role="status">
          <Check size={14} />
          <span>{success}</span>
          <button onClick={() => setSuccess("")} aria-label="Dismiss success">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Free vs Pro policy bar */}
      {policy && (
        <div className={`gh-policy${isPro ? " is-pro" : ""}`}>
          <div className="gh-policy-main">
            <span className={`gh-policy-badge${isPro ? " is-pro" : ""}`}>
              {isPro ? <><BadgeCheck size={13} /> {policy.tier}</> : <><Lock size={13} /> Free plan</>}
            </span>
            <span>
              {isPro
                ? "Unlimited repositories · commit stats refresh themselves every few hours."
                : `Up to ${policy.repoLimit} public repositories · manual refresh only.`}
            </span>
          </div>

          {!isPro && (
            <Link className="gh-upsell" to="/upgrade">
              <Sparkles size={14} /> Upgrade for unlimited repos, auto stats & Verified Coder
            </Link>
          )}
        </div>
      )}

      {!githubProfile ? (
        <div className="card">
          <div className="card-header">
            <CodeXml size={24} />
            <h2>Link Your GitHub Profile</h2>
          </div>
          <p className="card-description">
            Automatically fetch your public repositories, top languages, and commit history to showcase your developer portfolio.
            {policy && !isPro && ` The free plan keeps your ${policy.repoLimit} most recently updated repositories.`}
          </p>
          <form onSubmit={handleSync} className="form-grid">
            <label>
              GitHub Username
              <input
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="e.g., octocat"
                required
              />
            </label>
            <label>
              Personal Access Token
              <input
                type="password"
                value={token}
                onChange={(event) => setToken(event.target.value)}
                placeholder="ghp_xxxxxxxxxxxx"
                autoComplete="new-password"
                required
              />
              <small>
                Create a token with <code>public_repo</code> scope at{" "}
                <a href="https://github.com/settings/tokens" target="_blank" rel="noopener noreferrer">
                  GitHub Settings
                </a>
              </small>
            </label>
            <button type="submit" className="button primary" disabled={loading}>
              {loading ? <RefreshCw size={16} className="spin" /> : <CodeXml size={16} />}
              {loading ? "Syncing..." : "Sync Profile"}
            </button>
          </form>
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <CodeXml size={24} />
            <h2>
              {githubProfile.username}
              {githubProfile.verifiedCoder && (
                <span className="gh-verified" title="Verified Coder — Student Pro">
                  <BadgeCheck size={14} /> Verified Coder
                </span>
              )}
            </h2>
            <button className="button secondary danger" onClick={handleUnlink} disabled={loading}>
              <Trash2 size={16} />
              Unlink
            </button>
          </div>
          <p className="card-description">
            Last synced: {githubProfile.lastSyncedAt ? new Date(githubProfile.lastSyncedAt).toLocaleString() : "—"}
            {isPro
              ? githubProfile.statsUpdatedAt && ` · commit stats updated ${new Date(githubProfile.statsUpdatedAt).toLocaleString()}`
              : " · stats update when you press Manual refresh"}
          </p>

          <section>
            <h3>Top Languages</h3>
            <div className="language-stats">
              {githubProfile.topLanguages?.length > 0 ? (
                githubProfile.topLanguages.map((lang) => (
                  <div key={lang.language} className="language-bar">
                    <span>{lang.language}</span>
                    <div className="bar-container">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${(lang.count / githubProfile.topLanguages[0].count) * 100}%`,
                        }}
                      />
                    </div>
                    <span>{lang.count} repos</span>
                  </div>
                ))
              ) : (
                <p>No language data available.</p>
              )}
            </div>
          </section>

          <section>
            <h3>
              Repositories ({githubProfile.repositories?.length || 0})
              {!isPro && policy?.repoLimit && (
                <span className="gh-count-note">
                  of your GitHub repos — free plan shows {policy.repoLimit}
                </span>
              )}
            </h3>
            <div className="repo-grid">
              {githubProfile.repositories?.length > 0 ? (
                githubProfile.repositories.map((repo) => (
                  <a
                    key={repo.url}
                    href={repo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="repo-card"
                  >
                    <div className="repo-header">
                      <strong>{repo.name}</strong>
                      {repo.language && <span className="language-tag">{repo.language}</span>}
                    </div>
                    {repo.description && <p>{repo.description}</p>}
                    <div className="repo-stats">
                      <span>★ {repo.stars}</span>
                      <span>⑂ {repo.forks}</span>
                    </div>
                  </a>
                ))
              ) : (
                <p>No repositories found.</p>
              )}
            </div>
          </section>

          <section>
            <h3>Recent Commits</h3>
            <div className="commit-list">
              {githubProfile.commitHistory?.length > 0 ? (
                githubProfile.commitHistory.slice(0, isPro ? 20 : 10).map((commit, index) => (
                  <div key={`${commit.repo}-${commit.date}-${index}`} className="commit-item">
                    <span className="commit-repo">{commit.repo}</span>
                    <p className="commit-message">{commit.message}</p>
                    <span className="commit-date">
                      {new Date(commit.date).toLocaleDateString()}
                    </span>
                  </div>
                ))
              ) : (
                <p>No commit history available.</p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
