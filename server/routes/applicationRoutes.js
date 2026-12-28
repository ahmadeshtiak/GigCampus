const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { requireEmployer } = require("../middleware/requireEmployer");
const { requireStudent } = require("../middleware/requireStudent");
const { errorHandler } = require("../middleware/errorHandler");
const {
  previewGigMatch,
  getStudentApplications,
  createApplication,
  getEmployerApplications,
  recalculateApplicationMatch,
  updateApplicationStatus,
  rateApplication,
} = require("../controllers/applicationController");

const router = express.Router();

router.use(authMiddleware);

// MODULE 2 / FEATURE 1: Return applicants for gigs owned by the signed-in employer.
router.get("/employer", requireEmployer, getEmployerApplications);

// MODULE 2 / FEATURE 2: Allow employers to recalculate an applicant's ATS match.
router.post("/:id/recalculate-match", requireEmployer, recalculateApplicationMatch);

// Freemium / M2.2 (student side): pre-apply match check — missing skills before applying.
// Fixed path, so it stays above the "/:id" routes.
router.get("/preview/:gigId", requireStudent, previewGigMatch);

// MODULE 2 / FEATURE 1: Student endpoints power application submission and the student board.
router.get("/", requireStudent, getStudentApplications);
router.post("/", requireStudent, createApplication);
// MODULE 2 / FEATURE 1: Employers update the status that students see in their board.
router.patch("/:id/status", requireEmployer, updateApplicationStatus);

// MODULE 2 / FEATURE 3: Employers rate hired candidates; averages feed the dashboard "past ratings" filter.
router.put("/:id/rating", requireEmployer, rateApplication);

router.use(errorHandler);

module.exports = router;