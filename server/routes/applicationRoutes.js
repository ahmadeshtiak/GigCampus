// 23101106-Application Kanban Board — the URL map for the board. server.js mounts this at
// /api/applications, so router.get("/") becomes GET /api/applications (the student board).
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

// 23101106-Application Kanban Board: the three endpoints of the feature. GET fills the board,
// POST creates the "Applied" card, PATCH moves the card to another column.
// MODULE 2 / FEATURE 1: Student endpoints power application submission and the student board.
router.get("/", requireStudent, getStudentApplications);
router.post("/", requireStudent, createApplication);
// 23101106-Application Kanban Board: employers move cards between columns with this route.
// MODULE 2 / FEATURE 1: Employers update the status that students see in their board.
router.patch("/:id/status", requireEmployer, updateApplicationStatus);

// MODULE 2 / FEATURE 3: Employers rate hired candidates; averages feed the dashboard "past ratings" filter.
router.put("/:id/rating", requireEmployer, rateApplication);

router.use(errorHandler);

module.exports = router;