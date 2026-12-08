const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const {
  syncGitHubProfile,
  getGitHubProfile,
  unlinkGitHubProfile,
} = require("../controllers/githubController");

const router = express.Router();

router.post("/sync", authMiddleware, syncGitHubProfile);
router.get("/profile", authMiddleware, getGitHubProfile);
router.delete("/unlink", authMiddleware, unlinkGitHubProfile);

module.exports = router;
