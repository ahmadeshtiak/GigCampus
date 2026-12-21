// MODULE 3 / FEATURE 6: public Trust Score pages (no login required).
const express = require("express");
const rateLimit = require("express-rate-limit");

const { errorHandler } = require("../middleware/errorHandler");
const { getPublicStudent, getPublicEmployer } = require("../controllers/publicController");

const router = express.Router();

const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many profile requests. Please slow down." },
});

router.use(publicLimiter);
router.get("/students/:userId", getPublicStudent);
router.get("/employers/:userId", getPublicEmployer);

router.use(errorHandler);

module.exports = router;
