// Completion certificate endpoints [23201097].
const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { requireEmployer } = require("../middleware/requireEmployer");
const { errorHandler } = require("../middleware/errorHandler");
const { listCertificates, completeAndIssue } = require("../controllers/certificateController");

const router = express.Router();

router.use(authMiddleware);
router.get("/", listCertificates);
router.post("/", requireEmployer, completeAndIssue);
router.use(errorHandler);

module.exports = router;
