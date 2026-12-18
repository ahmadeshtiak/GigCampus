const express = require("express");
const { getUniversityLeaderboard } = require("../controllers/leaderboardController");
const { errorHandler } = require("../middleware/errorHandler");

const router = express.Router();
router.get("/", getUniversityLeaderboard);
router.use(errorHandler);
module.exports = router;
