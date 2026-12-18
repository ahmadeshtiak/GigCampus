const express = require("express");
const multer = require("multer");
const path = require("node:path");
const fs = require("node:fs");
const HttpError = require("../utils/httpError");
const authMiddleware = require("../middleware/authMiddleware");
const { getProfile, updateProfile, submitVerification } = require("../controllers/profileController");
const { errorHandler } = require("../middleware/errorHandler");

const router = express.Router();
const privateUploadDir = path.join(__dirname, "../uploads/identity");
fs.mkdirSync(privateUploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, privateUploadDir),
    filename: (_req, file, callback) => callback(null, `${Date.now()}-${require("node:crypto").randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  fileFilter: (_req, file, callback) => {
    if (["application/pdf", "image/jpeg", "image/png"].includes(file.mimetype)) callback(null, true);
    else callback(new HttpError(400, "Upload a PDF, JPEG, or PNG document."));
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.use(authMiddleware);
router.get("/", getProfile);
router.patch("/", updateProfile);
router.post("/verification", upload.single("document"), submitVerification);
router.use(errorHandler);

module.exports = router;
