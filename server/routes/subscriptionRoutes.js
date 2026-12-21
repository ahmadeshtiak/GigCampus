// MODULE 1 / FEATURE 1 (freemium): Student Pro subscription routes.
const express = require("express");
const rateLimit = require("express-rate-limit");

const authMiddleware = require("../middleware/authMiddleware");
const { errorHandler } = require("../middleware/errorHandler");
const {
  getSubscription,
  getPlans,
  upgrade,
  cancel,
} = require("../controllers/subscriptionController");

const router = express.Router();

// The pricing table is public: the landing page and upsell cards show it before sign-in.
router.get("/plans", getPlans);

router.use(authMiddleware);

// Protect the (simulated) checkout from accidental double-submits.
const checkoutLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 6,
  keyGenerator: (req) => req.user?.userId || "anonymous",
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Please wait a minute before changing your subscription again." },
});

router.get("/", getSubscription);
router.post("/upgrade", checkoutLimiter, upgrade);
router.post("/cancel", cancel);

router.use(errorHandler);

module.exports = router;
