const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { requireEmployer } = require("../middleware/requireEmployer");
const { requireStudent } = require("../middleware/requireStudent");
const { errorHandler } = require("../middleware/errorHandler");
const {
  getStudentApplications,
  createApplication,
  getEmployerApplications,
  updateApplicationStatus,
} = require("../controllers/applicationController");

const router = express.Router();

router.use(authMiddleware);

router.get("/employer", requireEmployer, getEmployerApplications);
router.get("/", requireStudent, getStudentApplications);
router.post("/", requireStudent, createApplication);
router.patch("/:id/status", requireEmployer, updateApplicationStatus);

router.use(errorHandler);

module.exports = router;
