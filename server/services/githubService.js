const axios = require("axios");

const GITHUB_API_BASE = "https://api.github.com";

class GitHubService {
  constructor(token) {
    this.token = token;
    this.headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.v3+json",
    };
  }

  async getUserProfile(username) {
    try {
      const response = await axios.get(
        `${GITHUB_API_BASE}/users/${username}`,
        { headers: this.headers }
      );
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
        `${GITHUB_API_BASE}/users/${username}/repos?sort=updated&per_page=100`,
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
        `${GITHUB_API_BASE}/repos/${username}/${repoName}/languages`,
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
        `${GITHUB_API_BASE}/repos/${username}/${repoName}/commits?per_page=${limit}`,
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

    const profile = await service.getUserProfile(username);
    const repositories = await service.getUserRepositories(username);
    const topLanguages = await service.aggregateLanguages(repositories);

    const commitHistory = [];
    const topRepos = repositories.slice(0, 5);

    for (const repo of topRepos) {
      const commits = await service.getUserCommitHistory(username, repo.name, 5);
      commitHistory.push(...commits);
    }

    commitHistory.sort((a, b) => new Date(b.date) - new Date(a.date));
    commitHistory.length = Math.min(commitHistory.length, 20);

    return {
      username,
      repositories,
      topLanguages,
      commitHistory,
      lastSyncedAt: new Date(),
    };
  }
}

module.exports = GitHubService;
