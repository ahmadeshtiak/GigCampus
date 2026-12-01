import { useEffect, useState } from "react";
import { Check, Github, RefreshCw, Trash2, X } from "lucide-react";
import api from "./services/api";

export default function GitHubPortfolio() {
  const [username, setUsername] = useState("");
  const [token, setToken] = useState("");
  const [githubProfile, setGithubProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetchGitHubProfile();
  }, []);

  const fetchGitHubProfile = async () => {
    try {
      const response = await api.get("/github/profile");
      setGithubProfile(response.data);
    } catch (err) {
      if (err.response?.status !== 404) {
        console.error("Failed to fetch GitHub profile:", err);
      }
    }
  };

  const handleSync = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await api.post("/github/sync", { username, token });
      setGithubProfile(response.data.githubProfile);
      setSuccess("GitHub profile synced successfully!");
      setUsername("");
      setToken("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to sync GitHub profile.");
    } finally {
      setLoading(false);
    }
  };

  const handleUnlink = async () => {
    if (!confirm("Are you sure you want to unlink your GitHub profile?")) {
      return;
    }

    setLoading(true);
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

  const dismissError = () => setError("");
  const dismissSuccess = () => setSuccess("");

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Portfolio Integration</p>
          <h1>GitHub Portfolio Sync</h1>
        </div>
      </div>

      {error && (
        <div className="status error">
          <span>{error}</span>
          <button onClick={dismissError} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      )}

      {success && (
        <div className="status success">
          <Check size={14} />
          <span>{success}</span>
          <button onClick={dismissSuccess} aria-label="Dismiss success">
            <X size={14} />
          </button>
        </div>
      )}

      {!githubProfile ? (
        <div className="card">
          <div className="card-header">
            <Github size={24} />
            <h2>Link Your GitHub Profile</h2>
          </div>
          <p className="card-description">
            Automatically fetch your public repositories, top languages, and commit history to showcase your developer portfolio.
          </p>
          <form onSubmit={handleSync} className="form-grid">
            <label>GitHub Username
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., octocat"
                required
              />
            </label>
            <label>Personal Access Token
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="ghp_xxxxxxxxxxxx"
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
              {loading ? <RefreshCw size={16} className="spin" /> : <Github size={16} />}
              {loading ? "Syncing..." : "Sync Profile"}
            </button>
          </form>
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <Github size={24} />
            <h2>{githubProfile.username}</h2>
            <button
              className="button secondary danger"
              onClick={handleUnlink}
              disabled={loading}
            >
              <Trash2 size={16} />
              Unlink
            </button>
          </div>
          <p className="card-description">
            Last synced: {new Date(githubProfile.lastSyncedAt).toLocaleString()}
          </p>

          <section>
            <h3>Top Languages</h3>
            <div className="language-stats">
              {githubProfile.topLanguages?.length > 0 ? (
                githubProfile.topLanguages.map((lang, index) => (
                  <div key={index} className="language-bar">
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
            <h3>Repositories ({githubProfile.repositories?.length || 0})</h3>
            <div className="repo-grid">
              {githubProfile.repositories?.length > 0 ? (
                githubProfile.repositories.slice(0, 10).map((repo, index) => (
                  <a
                    key={index}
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
                githubProfile.commitHistory.slice(0, 10).map((commit, index) => (
                  <div key={index} className="commit-item">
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
