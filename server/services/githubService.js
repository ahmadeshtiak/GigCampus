const axios = require("axios");

const GITHUB_API_BASE = "https://api.github.com";

class GitHubService {
  // A token is optional: public repositories, stars, forks and commits are readable
  // without one (GitHub's 60 requests/hour anonymous limit applies). Pro auto-refresh
  // uses the anonymous client so no personal access token has to be stored on the server.
  constructor(token = "") {
    this.headers = {
      Accept: "application/vnd.github.v3+json",
    };

    if (token) this.headers.Authorization = `Bearer ${token}`;
  }

  async getUserProfile(username) {
    try {
      const response = await axios.get(`${GITHUB_API_BASE}/users/${encodeURIComponent(username)}`, {
        headers: this.headers,
      });
      return response.data;
    } catch (error) {
      throw new Error(
        `Failed to fetch GitHub profile: ${error.response?.data?.message || error.message}`
      );
    }
  }

  async getUserRepositories(username) {
    try {
      const response = await axios.get(
        `${GITHUB_API_BASE}/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=100`,
        { headers: this.headers }
      );
      return response.data.map((repo) => ({
        name: repo.name,
        description: repo.description,
        url: repo.html_url,
        language: repo.language,
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        fork: Boolean(repo.fork),
        isPrivate: Boolean(repo.private),
        createdAt: repo.created_at,
        updatedAt: repo.updated_at,
      }));
    } catch (error) {
      throw new Error(
        `Failed to fetch repositories: ${error.response?.data?.message || error.message}`
      );
    }
  }

  async getRepositoryLanguages(username, repoName) {
    try {
      const response = await axios.get(
        `${GITHUB_API_BASE}/repos/${encodeURIComponent(username)}/${encodeURIComponent(repoName)}/languages`,
        { headers: this.headers }
      );
      return response.data;
    } catch (error) {
      console.error(
        `Failed to fetch languages for ${repoName}:`,
        error.response?.data?.message || error.message
      );
      return {};
    }
  }

  async getUserCommitHistory(username, repoName, limit = 10) {
    try {
      const response = await axios.get(
        `${GITHUB_API_BASE}/repos/${encodeURIComponent(username)}/${encodeURIComponent(repoName)}/commits?per_page=${limit}`,
        { headers: this.headers }
      );
      return response.data.map((commit) => ({
        repo: repoName,
        message: commit.commit.message,
        date: commit.commit.author.date,
      }));
    } catch (error) {
      console.error(
        `Failed to fetch commits for ${repoName}:`,
        error.response?.data?.message || error.message
      );
      return [];
    }
  }

  async aggregateLanguages(repositories) {
    const languageStats = {};

    for (const repo of repositories) {
      if (repo.language) {
        languageStats[repo.language] = (languageStats[repo.language] || 0) + 1;
      }
    }

    return Object.entries(languageStats)
      .map(([language, count]) => ({ language, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }

  // ---- Freemium / M1.2: how many repos a sync keeps ----
  // repoLimit null (or omitted) means unlimited (Pro). Free accounts keep the N most
  // recently updated public repositories.
  async syncGitHubProfile(username, token, { repoLimit = null, includeCommitHistory = true } = {}) {
    const service = new GitHubService(token);
    const profile = await service.getUserProfile(username);
    const allRepositories = await service.getUserRepositories(username)
      // Public, non-fork repositories only: this is a portfolio, not a mirror of GitHub.
      .then((repos) => repos.filter((repo) => !repo.fork && !repo.isPrivate));

    const repositories = Number.isFinite(repoLimit) ? allRepositories.slice(0, repoLimit) : allRepositories;
    const topLanguages = await service.aggregateLanguages(repositories);

    let commitHistory = [];
    if (includeCommitHistory) {
      // Pro gets deeper commit stats; the free tier still sees its 2 repositories' commits.
      const perRepo = repoLimit ? 5 : 10;
      const reposToScan = repoLimit ? repositories : repositories.slice(0, 10);

      for (const repo of reposToScan) {
        commitHistory.push(...await service.getUserCommitHistory(username, repo.name, perRepo));
      }

      commitHistory.sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    return {
      username: profile.login || username,
      publicRepos: profile.public_repos || allRepositories.length,
      followers: profile.followers || 0,
      repositories,
      totalRepositories: allRepositories.length,
      topLanguages,
      commitHistory: commitHistory.slice(0, repoLimit ? 20 : 60),
      lastSyncedAt: new Date(),
    };
  }

  // Refreshes stars / forks / languages / commits for repositories already stored on the
  // account. Used by the Pro "auto-updating commit stats" and by the manual refresh button.
  async refreshRepositoryStats(username, storedRepositories = [], { repoLimit = null, token = "" } = {}) {
    const service = new GitHubService(token);
    const fresh = await service.getUserRepositories(username);
    const freshByName = new Map(fresh.map((repo) => [repo.name, repo]));

    const merged = storedRepositories
      .map((stored) => {
        const match = freshByName.get(stored.name);
        return match ? { ...stored, ...match } : stored;
      })
      .filter(Boolean);

    const limited = Number.isFinite(repoLimit) ? merged.slice(0, repoLimit) : merged;

    const topLanguages = await service.aggregateLanguages(limited);
    const commitHistory = [];

    for (const repo of limited.slice(0, 10)) {
      commitHistory.push(...await service.getUserCommitHistory(username, repo.name, 5));
    }

    commitHistory.sort((a, b) => new Date(b.date) - new Date(a.date));

    return {
      repositories: limited,
      topLanguages,
      commitHistory: commitHistory.slice(0, 60),
    };
  }
}

module.exports = GitHubService;
