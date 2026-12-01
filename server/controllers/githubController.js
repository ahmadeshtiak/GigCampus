const User = require("../models/User");
const GitHubService = require("../services/githubService");

const syncGitHubProfile = async (req, res) => {
  try {
    const { username, token } = req.body;

    if (!username || !token) {
      return res.status(400).json({
        message: "GitHub username and personal access token are required.",
      });
    }

    const userId = req.user.userId;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const githubService = new GitHubService();
    const profileData = await githubService.syncGitHubProfile(username, token);

    user.githubProfile = {
      username: profileData.username,
      token,
      repositories: profileData.repositories,
      topLanguages: profileData.topLanguages,
      commitHistory: profileData.commitHistory,
      lastSyncedAt: profileData.lastSyncedAt,
    };

    await user.save();

    res.status(200).json({
      message: "GitHub profile synced successfully.",
      githubProfile: {
        username: user.githubProfile.username,
        repositories: user.githubProfile.repositories,
        topLanguages: user.githubProfile.topLanguages,
        commitHistory: user.githubProfile.commitHistory,
        lastSyncedAt: user.githubProfile.lastSyncedAt,
      },
    });
  } catch (error) {
    console.error("GitHub sync error:", error);
    res.status(500).json({
      message: error.message || "Failed to sync GitHub profile.",
    });
  }
};

const getGitHubProfile = async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    if (!user.githubProfile || !user.githubProfile.username) {
      return res.status(404).json({
        message: "No GitHub profile linked.",
      });
    }

    res.status(200).json({
      username: user.githubProfile.username,
      repositories: user.githubProfile.repositories,
      topLanguages: user.githubProfile.topLanguages,
      commitHistory: user.githubProfile.commitHistory,
      lastSyncedAt: user.githubProfile.lastSyncedAt,
    });
  } catch (error) {
    console.error("Get GitHub profile error:", error);
    res.status(500).json({
      message: "Failed to fetch GitHub profile.",
    });
  }
};

const unlinkGitHubProfile = async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    user.githubProfile = undefined;
    await user.save();

    res.status(200).json({
      message: "GitHub profile unlinked successfully.",
    });
  } catch (error) {
    console.error("Unlink GitHub profile error:", error);
    res.status(500).json({
      message: "Failed to unlink GitHub profile.",
    });
  }
};

module.exports = {
  syncGitHubProfile,
  getGitHubProfile,
  unlinkGitHubProfile,
};
