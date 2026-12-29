// 23101106-Automated Invoicing — the URL map. server.js mounts this at /api/invoices, so
// router.get("/employer") becomes GET /api/invoices/employer.
const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { errorHandler } = require("../middleware/errorHandler");
const {
  getEmployerInvoices,
  getStudentLedger,
  downloadInvoicePDF,
} = require("../controllers/invoiceController");

const router = express.Router();

router.use(authMiddleware);

// 23101106-Automated Invoicing: employer receipts, student ledger, and the PDF download.
router.get("/employer", getEmployerInvoices);
router.get("/student/ledger", getStudentLedger);
router.get("/:id/download", downloadInvoicePDF);

router.use(errorHandler);

module.exports = router;
