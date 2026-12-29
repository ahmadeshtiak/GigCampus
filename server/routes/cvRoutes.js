// 23101106-CV Builder — the URL map for the CV feature. server.js mounts this file at /api/cv,
// so router.post("/grammar-check") below becomes POST /api/cv/grammar-check.
// ORDER MATTERS: fixed paths (/templates, /grammar-check) must stay ABOVE "/:userId".
const express = require("express");
const rateLimit = require("express-rate-limit");

const {
  getCV,
  saveCV,
  getTemplates,
  getPublicCV,
  checkGrammar,
  generateSummary,
  refineCvText,
} = require("../controllers/cvController");
const authMiddleware = require("../middleware/authMiddleware");
const { loadSubscription, requirePro } = require("../middleware/requirePro");
const { errorHandler } = require("../middleware/errorHandler");

const router = express.Router();

// Anyone may read the public CV of one student (used by /campus/students/:id and the Trust Score).
router.get("/public/:userId", getPublicCV);

// Every CV route is private: previously the LanguageTool proxy was open to the internet, which
// let anonymous traffic burn the paid quota. It is now a Student Pro feature behind login.
router.use(authMiddleware);

// Per-account quotas for the paid external APIs (LanguageTool + the AI provider).
const grammarLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: Number(process.env.GRAMMAR_DAILY_LIMIT) || 100,
  keyGenerator: (req) => req.user?.userId || "anonymous",
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "You have reached today's grammar & tone check limit. It resets in 24 hours." },
});

const summaryLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: Number(process.env.AI_SUMMARY_DAILY_LIMIT) || 20,
  keyGenerator: (req) => req.user?.userId || "anonymous",
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "You have reached today's AI summary limit. It resets in 24 hours." },
});

// "Refine with AI" has its own allowance: refining project descriptions is more frequent than
// generating a summary, so it gets a larger budget of the same provider.
const refineLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: Number(process.env.AI_REFINE_DAILY_LIMIT) || 60,
  keyGenerator: (req) => req.user?.userId || "anonymous",
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "You have reached today's AI refine limit. It resets in 24 hours." },
});

// 23101106-CV Builder: the three Student Pro endpoints. Each one is guarded by a per-account
// daily rate limit and by requirePro(...) so the external API quota cannot be abused.
// Fixed paths MUST stay above "/:userId".
router.get("/templates", loadSubscription, getTemplates);
router.post("/grammar-check", requirePro("grammar_rewrite"), grammarLimiter, checkGrammar);
router.post("/summary", requirePro("ai_summary"), summaryLimiter, generateSummary);
router.post("/refine", requirePro("ai_rewrite"), refineLimiter, refineCvText);

// 23101106-CV Builder: the free tier — the manual builder + a single basic template.
// POST /api/cv saves, GET /api/cv/:userId loads the form back.
// Plan resolution happens inside saveCV so ownership errors still answer without a query.
router.post("/", saveCV);
router.get("/:userId", getCV);

router.use(errorHandler);

module.exports = router;
