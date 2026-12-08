const axios = require("axios");

const GITHUB_API_BASE = "https://api.github.com";

class GitHubService {
  constructor(token) {
    this.headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.v3+json",
    };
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

  async syncGitHubProfile(username, token) {
    const service = new GitHubService(token);
    await service.getUserProfile(username);
    const repositories = await service.getUserRepositories(username);
    const topLanguages = await service.aggregateLanguages(repositories);
    const commitHistory = [];

    for (const repo of repositories.slice(0, 5)) {
      commitHistory.push(...await service.getUserCommitHistory(username, repo.name, 5));
    }

    commitHistory.sort((a, b) => new Date(b.date) - new Date(a.date));

    return {
      username,
      repositories,
      topLanguages,
      commitHistory: commitHistory.slice(0, 20),
      lastSyncedAt: new Date(),
    };
  }
}

module.exports = GitHubService;
