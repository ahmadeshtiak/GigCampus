const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { requireEmployer } = require("../middleware/requireEmployer");
const { requireStudent } = require("../middleware/requireStudent");
const {
  rejectLegacyPaymentRelease,
  createMonthlyPaymentObligations,
  getStudentPayments,
  getEmployerPayments,
  markPaymentSent,
  confirmPaymentReceived,
  finalizePayment,
  getMyLedger,
  getEmployerReceipts,
} = require("../controllers/ledgerController");
const { errorHandler } = require("../middleware/errorHandler");

const router = express.Router();
router.use(authMiddleware);
router.get("/student", requireStudent, getMyLedger);
router.get("/employer", requireEmployer, getEmployerReceipts);
router.get("/student/payments", requireStudent, getStudentPayments);
router.get("/employer/payments", requireEmployer, getEmployerPayments);
router.post("/employer/payments/refresh", requireEmployer, createMonthlyPaymentObligations);
router.post("/milestones/:id/release", requireEmployer, rejectLegacyPaymentRelease);
router.patch("/payments/:id/sent", requireEmployer, markPaymentSent);
router.patch("/payments/:id/confirm", requireStudent, confirmPaymentReceived);
router.patch("/payments/:id/complete", requireEmployer, finalizePayment);
router.use(errorHandler);
module.exports = router;
