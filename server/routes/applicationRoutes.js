const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { requireEmployer } = require("../middleware/requireEmployer");
const { requireStudent } = require("../middleware/requireStudent");
const { errorHandler } = require("../middleware/errorHandler");
const {
  getStudentApplications,
  createApplication,
  getEmployerApplications,
  recalculateApplicationMatch,
  updateApplicationStatus,
} = require("../controllers/applicationController");

const router = express.Router();

router.use(authMiddleware);

router.get("/employer", requireEmployer, getEmployerApplications);

// MODULE 2 / FEATURE 2: Allow employers to recalculate an applicant's ATS match.
router.post("/:id/recalculate-match", requireEmployer, recalculateApplicationMatch);

router.get("/", requireStudent, getStudentApplications);
router.post("/", requireStudent, createApplication);
router.patch("/:id/status", requireEmployer, updateApplicationStatus);

router.use(errorHandler);

module.exports = router;