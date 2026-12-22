const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const authMiddleware = require("../middleware/authMiddleware");
const { requireEmployer } = require("../middleware/requireEmployer");
const { requireStudent } = require("../middleware/requireStudent");
const { errorHandler } = require("../middleware/errorHandler");
const HttpError = require("../utils/httpError");
const {
  createMilestone,
  getEmployerMilestones,
  getStudentMilestones,
  getMilestoneById,
  uploadMilestoneFile,
  downloadMilestoneFile,
  updateSubtask,
  updateMilestoneStatus,
} = require("../controllers/milestoneController");

// Scans and certificates [23201097]
const { autoScanSubmission, holdApprovalWhileScanning } = require("../middleware/submissionScan");
const { isTextOrCodeFile } = require("../services/submissionScanService");
const { blockCompletedHire } = require("../controllers/certificateController");

const router = express.Router();

const uploadDir = path.join(__dirname, "../uploads/milestones");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    "application/pdf",
    "application/zip",
    "application/x-zip-compressed",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
    "image/jpeg",
    "image/png",
    "image/gif",
  ];
  if (allowedTypes.includes(file.mimetype) || isTextOrCodeFile(file.originalname)) {
    cb(null, true);
  } else {
    cb(new HttpError(400, "Invalid file type. Upload a PDF, ZIP, DOCX, image, text, or code file."), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.use(authMiddleware);

router.get("/employer", requireEmployer, getEmployerMilestones);
router.get("/student", requireStudent, getStudentMilestones);
router.get("/:id/file", downloadMilestoneFile);
router.get("/:id", getMilestoneById);
router.post("/", requireEmployer, blockCompletedHire, createMilestone);
router.post("/:id/upload", requireStudent, upload.single("file"), autoScanSubmission, uploadMilestoneFile);
router.patch("/:id/subtasks/:subtaskId", requireStudent, updateSubtask);
router.patch("/:id/status", requireEmployer, holdApprovalWhileScanning, updateMilestoneStatus);

router.use(errorHandler);

module.exports = router;
