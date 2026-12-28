// Freemium / M1.2: GitHub Portfolio Sync routes.
const express = require("express");
const rateLimit = require("express-rate-limit");
const authMiddleware = require("../middleware/authMiddleware");
const { errorHandler } = require("../middleware/errorHandler");
const {
  syncGitHubProfile,
  getGitHubProfile,
  refreshGitHubProfile,
  unlinkGitHubProfile,
} = require("../controllers/githubController");

const router = express.Router();

router.use(authMiddleware);

// GitHub allows 60 requests/hour without a token; one sync spends several, so cap re-syncs.
const syncLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 6,
  keyGenerator: (req) => req.user?.userId || "anonymous",
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Please wait a minute before syncing your GitHub profile again." },
});

router.post("/sync", syncLimiter, syncGitHubProfile);
router.post("/refresh", syncLimiter, refreshGitHubProfile);
router.get("/profile", getGitHubProfile);
router.delete("/unlink", unlinkGitHubProfile);

router.use(errorHandler);

module.exports = router;
