const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const {
  syncGitHubProfile,
  getGitHubProfile,
  unlinkGitHubProfile,
} = require("../controllers/githubController");

router.post("/sync", authMiddleware, syncGitHubProfile);
router.get("/profile", authMiddleware, getGitHubProfile);
router.delete("/unlink", authMiddleware, unlinkGitHubProfile);

module.exports = router;
