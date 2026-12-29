// 23101106-University Leaderboard — the URL map. server.js mounts this at /api/leaderboard
// and the route is PUBLIC (no authMiddleware), so the ranking is visible without logging in.
const express = require("express");
const { getUniversityLeaderboard } = require("../controllers/leaderboardController");
const { errorHandler } = require("../middleware/errorHandler");

const router = express.Router();
router.get("/", getUniversityLeaderboard);
router.use(errorHandler);
module.exports = router;
