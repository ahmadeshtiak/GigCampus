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
  releasePayment,
  gatewayCallback,
  getMyLedger,
  getEmployerReceipts,
} = require("../controllers/ledgerController");
const { errorHandler } = require("../middleware/errorHandler");

const router = express.Router();

// MODULE 3 / FEATURE 5: gateway callback (SSLCommerz / Stripe / bKash post here after
// checkout). It must stay above the auth middleware: the provider calls it, so the
// gateway reference is re-verified with the provider instead of trusting the caller.
router.post("/payments/gateway/callback", gatewayCallback);
router.get("/payments/gateway/callback", gatewayCallback);

router.use(authMiddleware);
// 23101106-Automated Invoicing: the earnings-ledger / payment-receipt endpoints.
router.get("/student", requireStudent, getMyLedger);
router.get("/employer", requireEmployer, getEmployerReceipts);
router.get("/student/payments", requireStudent, getStudentPayments);
router.get("/employer/payments", requireEmployer, getEmployerPayments);
router.post("/employer/payments/refresh", requireEmployer, createMonthlyPaymentObligations);
router.post("/milestones/:id/release", requireEmployer, rejectLegacyPaymentRelease);
router.patch("/payments/:id/sent", requireEmployer, markPaymentSent);
router.patch("/payments/:id/confirm", requireStudent, confirmPaymentReceived);
router.patch("/payments/:id/complete", requireEmployer, finalizePayment);

// Automatic gateway release: start or retry it for a pending / failed payment.
router.post("/payments/:id/release", requireEmployer, releasePayment);

router.use(errorHandler);
module.exports = router;
