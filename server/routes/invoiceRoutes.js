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

router.get("/employer", getEmployerInvoices);
router.get("/student/ledger", getStudentLedger);
router.get("/:id/download", downloadInvoicePDF);

router.use(errorHandler);

module.exports = router;
