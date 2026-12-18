// MODULE 3 / FEATURE 3
// Digital Contract API Routes [23101024]

const express = require("express");
const rateLimit = require("express-rate-limit");
const multer = require("multer");

const authMiddleware = require(
  "../middleware/authMiddleware"
);

const {
  requireEmployer,
} = require("../middleware/requireEmployer");

const {
  errorHandler,
} = require("../middleware/errorHandler");

// Existing contract management functionality.
const {
  createContract,
  getContracts,
  getContractById,
  updateContract,
  sendForReview,
  addSuggestion,
  resolveSuggestion,
  requestConfirmation,
} = require("../controllers/contractController");

// AI assistance functionality.
const {
  assistContract,
} = require("../controllers/contractAiController");

// Digital signatures, confirmations, and PDF functionality.
const {
  uploadSignature,
  confirmContract,
  retryFinalization,
  downloadContractPdf,
} = require(
  "../controllers/contractSigningController"
);

const router = express.Router();

// Every contract endpoint requires authentication.
router.use(authMiddleware);

// ============================================================
// AI REQUEST RATE LIMITING [23101024]
// ============================================================

const contractAiLimiter = rateLimit({
  windowMs: 60 * 1000,

  limit: 8,

  keyGenerator: (req) => req.user.userId,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    message:
      "Too many AI requests. Please wait a minute.",
  },
});

// ============================================================
// SIGNATURE UPLOAD CONFIGURATION [23101024]
// ============================================================

// Signature uploads are held temporarily in memory.
//
// Accepted images are validated by the PDF service
// and stored privately in MongoDB, not a public folder.
const signatureUpload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 2 * 1024 * 1024,

    files: 1,

    fields: 1,

    fieldSize: 32,

    parts: 3,
  },
});

// Limit repeated signature uploads and PDF generation requests.
const signingLimiter = rateLimit({
  windowMs: 60 * 1000,

  limit: 15,

  keyGenerator: (req) => req.user.userId,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    message:
      "Too many signing requests. Please wait a minute.",
  },
});

// ============================================================
// AI CONTRACT ASSISTANCE [23101024]
// ============================================================

// Generates editable AI suggestions without saving changes.
router.post(
  "/:id/ai-assist",
  requireEmployer,
  contractAiLimiter,
  assistContract
);

// ============================================================
// CONTRACT RETRIEVAL [23101024]
// ============================================================

// Both parties can view their own authorized contracts.
router.get("/", getContracts);

router.get("/:id", getContractById);

// ============================================================
// CONTRACT CREATION AND EDITING [23101024]
// ============================================================

// Only employers can create contracts.
router.post(
  "/",
  requireEmployer,
  createContract
);

// Only employers can edit contract content.
router.patch(
  "/:id",
  requireEmployer,
  updateContract
);

// ============================================================
// CONTRACT REVIEW WORKFLOW [23101024]
// ============================================================

// Employer shares the contract with the hired student.
router.post(
  "/:id/review",
  requireEmployer,
  sendForReview
);

// Both parties can suggest changes.
router.post(
  "/:id/suggestions",
  addSuggestion
);

// Employer resolves requested changes.
router.patch(
  "/:id/suggestions/:suggestionId/resolve",
  requireEmployer,
  resolveSuggestion
);

// Employer requests both parties' signatures and confirmations.
router.post(
  "/:id/request-confirmation",
  requireEmployer,
  requestConfirmation
);

// ============================================================
// DIGITAL CONTRACT SIGNING [23101024]
// ============================================================

// Both authorized participants may upload their own signatures.
router.post(
  "/:id/signature",
  signingLimiter,
  signatureUpload.single("signature"),
  uploadSignature
);

// Explicit confirmation of the current contract revision.
router.post(
  "/:id/confirm",
  signingLimiter,
  confirmContract
);

// Retry finalization if PDF generation temporarily fails.
router.post(
  "/:id/finalize",
  signingLimiter,
  retryFinalization
);

// Download the finalized PDF through an authenticated endpoint.
router.get(
  "/:id/pdf",
  downloadContractPdf
);

// Reuse the project's existing error-handling middleware.
router.use(errorHandler);

module.exports = router;