// ============================================================
// Freemium / M1.2: GitHub Portfolio Sync.
//   Free   — sync up to 2 public repositories, manual refresh only.
//   Pro    — unlimited repositories, commit stats that refresh themselves, and the
//            "Verified Coder" badge on the profile.
// ============================================================
const User = require("../models/User");
const GitHubService = require("../services/githubService");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const { planState } = require("../utils/subscription");
const { FREE_LIMITS, tierName } = require("../constants/billing");

// How long a Pro profile's commit stats stay fresh before the API refreshes them on read.
const AUTO_REFRESH_AFTER_MS = 6 * 60 * 60 * 1000;

// What the free tier gets, and what an upgrade would add.
const syncPolicy = (subscription) => {
  const unlimited = subscription.active;
  return {
    tier: subscription.tierName,
    pro: subscription.active,
    repoLimit: unlimited ? null : FREE_LIMITS.githubRepos,
    unlimitedRepos: unlimited,
    autoStats: Boolean(subscription.active),
    verifiedBadge: Boolean(subscription.active),
    upgradeTier: tierName(subscription.role),
  };
};

const profilePayload = (user, subscription) => ({
  githubProfile: user.githubProfile || null,
  policy: syncPolicy(subscription),
});

// GET /api/github/profile
// Pro accounts get their commit stats refreshed automatically when they go stale;
// free accounts only see what their last manual refresh produced.
const getGitHubProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.userId);
  if (!user) throw new HttpError(404, "User not found.");

  const subscription = planState(user);

  if (!user.githubProfile?.username) {
    return res.status(200).json({ githubProfile: null, policy: syncPolicy(subscription) });
  }

  const lastSynced = user.githubProfile.lastSyncedAt ? new Date(user.githubProfile.lastSyncedAt).getTime() : 0;
  const stale = Date.now() - lastSynced > AUTO_REFRESH_AFTER_MS;

  // Auto-updating commit stats: Pro only. Uses GitHub's public endpoints, so no personal
  // access token has to be kept on the server.
  if (subscription.active && stale) {
    try {
      const service = new GitHubService();
      const refreshed = await service.refreshRepositoryStats(
        user.githubProfile.username,
        user.githubProfile.repositories || []
      );

      user.githubProfile.repositories = refreshed.repositories;
      user.githubProfile.commitHistory = refreshed.commitHistory;
      user.githubProfile.topLanguages = refreshed.topLanguages;
      user.githubProfile.statsUpdatedAt = new Date();
      await user.save();
    } catch (error) {
      // A failed refresh must never break the page: keep the last good numbers.
      console.warn("GitHub auto-refresh failed:", error.message);
    }
  }

  res.status(200).json(profilePayload(user, subscription));
});

// POST /api/github/sync  { username, token }
const syncGitHubProfile = asyncHandler(async (req, res) => {
  const { username, token } = req.body;

  if (typeof username !== "string" || !username.trim() || typeof token !== "string" || !token.trim()) {
    throw new HttpError(400, "GitHub username and personal access token are required.");
  }

  const user = await User.findById(req.user.userId);
  if (!user) throw new HttpError(404, "User not found.");

  const subscription = planState(user);
  const policy = syncPolicy(subscription);

  const profileData = await new GitHubService().syncGitHubProfile(username.trim(), token, {
    // Free accounts store the 2 most recently updated repos, Pro stores everything.
    repoLimit: policy.repoLimit,
    includeCommitHistory: true,
  });

  user.githubProfile = {
    username: profileData.username,
    repositories: profileData.repositories,
    topLanguages: profileData.topLanguages,
    commitHistory: profileData.commitHistory,
    lastSyncedAt: profileData.lastSyncedAt,
    statsUpdatedAt: profileData.lastSyncedAt,
    repoCount: profileData.repositories.length,
    repoLimit: policy.repoLimit,
    verifiedCoder: policy.verifiedBadge,
  };
  await user.save();

  res.status(200).json({
    message: policy.unlimitedRepos
      ? "GitHub profile synced. All repositories and commit stats are up to date."
      : `GitHub profile synced. The free plan keeps your ${FREE_LIMITS.githubRepos} most recently updated repositories.`,
    ...profilePayload(user, subscription),
  });
});

// POST /api/github/refresh - manual refresh of the stored repositories.
// Free accounts may use it any time (it is the only way they update); Pro accounts use it
// to force the auto-refresh early.
const refreshGitHubProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.userId);
  if (!user) throw new HttpError(404, "User not found.");
  if (!user.githubProfile?.username) {
    throw new HttpError(409, "Link your GitHub account before refreshing.");
  }

  const subscription = planState(user);
  const policy = syncPolicy(subscription);
  const service = new GitHubService();

  const refreshed = await service.refreshRepositoryStats(
    user.githubProfile.username,
    user.githubProfile.repositories || [],
    { repoLimit: policy.repoLimit }
  );

  user.githubProfile.repositories = refreshed.repositories;
  user.githubProfile.commitHistory = refreshed.commitHistory;
  user.githubProfile.topLanguages = refreshed.topLanguages;
  user.githubProfile.statsUpdatedAt = new Date();
  user.githubProfile.lastSyncedAt = new Date();
  user.githubProfile.repoCount = refreshed.repositories.length;
  await user.save();

  res.json({
    message: "GitHub commit stats refreshed.",
    ...profilePayload(user, subscription),
  });
});

// DELETE /api/github/unlink
const unlinkGitHubProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.userId);
  if (!user) throw new HttpError(404, "User not found.");

  user.githubProfile = undefined;
  await user.save();

  res.status(200).json({ message: "GitHub profile unlinked successfully." });
});

module.exports = {
  syncGitHubProfile,
  getGitHubProfile,
  refreshGitHubProfile,
  unlinkGitHubProfile,
  syncPolicy,
};
