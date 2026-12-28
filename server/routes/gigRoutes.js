const express = require("express");
const rateLimit = require("express-rate-limit");

const { getGigs, getGigFilterOptions } = require("../controllers/gigController");

// Feature 3 (employer gig posting + AI Job Description Enhancer)
const {
  enhanceDescription,
  createGig,
  getEmployerGigs,
  getPostingUsage,
  updateGig,
  updateGigStatus,
} = require("../controllers/gigPostingController");

const authMiddleware = require("../middleware/authMiddleware");
const { requireEmployer } = require("../middleware/requireEmployer");
const { requireTierFeature } = require("../middleware/requirePro");
const { errorHandler } = require("../middleware/errorHandler");

const router = express.Router();

// Protect all gig routes with authentication.
router.use(authMiddleware);

// Limits AI calls per employer (protects the AI API key).
const enhanceLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.user?.userId || "anonymous",
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "You are enhancing too quickly. Please wait a minute and try again." },
});

// ---- Feature 3 (employers) ----
// Fixed paths MUST stay above the "/:id" routes.
// Freemium / M1.3: the AI JD Enhancer is an SME Pro feature.
router.post("/enhance-description", requireEmployer, requireTierFeature("ai_jd", "employer"), enhanceLimiter, enhanceDescription);
router.get("/employer", requireEmployer, getEmployerGigs);
// What the current plan still allows (2 gigs/month on free, unlimited on SME Pro).
router.get("/employer/usage", requireEmployer, getPostingUsage);

// Create / publish a gig (status "open") or save a draft (status "draft").
// This replaces the earlier createGig in gigController.js, which is no longer routed.
router.post("/", requireEmployer, createGig);

router.patch("/:id/status", requireEmployer, updateGigStatus);
router.patch("/:id", requireEmployer, updateGig);

// ---- Feature 4 (students) ----
// Filter values that exist in the open gigs (categories, locations, page sizes).
// Fixed path, so it must stay above the "/:id" routes.
router.get("/filters", getGigFilterOptions);

// Allow authenticated students to search, filter, sort and page through gigs.
// Query: ?page&limit&sort&keywords&skills&jobType&workMode&experienceLevel
//        &category&minStipend&maxStipend&location&matchOnly&includeApplied
router.get("/", getGigs);

// Formats errors raised by the Feature 3 handlers above (validation, AI, ownership).
router.use(errorHandler);

module.exports = router;
