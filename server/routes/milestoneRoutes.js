const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const authMiddleware = require("../middleware/authMiddleware");
const { requireEmployer } = require("../middleware/requireEmployer");
const { requireStudent } = require("../middleware/requireStudent");
const { errorHandler } = require("../middleware/errorHandler");
const {
  createMilestone,
  getEmployerMilestones,
  getStudentMilestones,
  getMilestoneById,
  uploadMilestoneFile,
  updateMilestoneStatus,
} = require("../controllers/milestoneController");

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
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Invalid file type. Only PDF, ZIP, DOCX, and images are allowed."), false);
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
router.get("/:id", getMilestoneById);
router.post("/", requireEmployer, createMilestone);
router.post("/:id/upload", requireStudent, upload.single("file"), uploadMilestoneFile);
router.patch("/:id/status", requireEmployer, updateMilestoneStatus);

router.use(errorHandler);

module.exports = router;
