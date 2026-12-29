// 23101106-Automated Invoicing — the HTTP layer of MODULE 3 / FEATURE 7.
//   getEmployerInvoices -> the SME's "Tax Receipts" page  (GET /api/invoices/employer)
//   getStudentLedger    -> the student's "Earnings Ledger" (GET /api/invoices/student/ledger)
//   downloadInvoicePDF  -> the "Download PDF" button        (GET /api/invoices/:id/download)
const mongoose = require("mongoose");
const Invoice = require("../models/Invoice");
const { createInvoiceForMilestone, generateInvoicePDF } = require("../services/invoiceService");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

// 23101106-Automated Invoicing: all invoices where this employer was the buyer (the tax receipts).
const getEmployerInvoices = asyncHandler(async (req, res) => {
  const invoices = await Invoice.find({ employerId: req.user.userId })
    .populate("gigId", "title")
    .populate("studentId", "name profile")
    .populate("milestoneId", "title")
    .sort({ createdAt: -1 })
    .lean();

  res.json({ invoices });
});

// 23101106-Automated Invoicing: the student's earnings ledger + the four summary totals shown
// as cards at the top of the page (gross, commission, tax, net).
const getStudentLedger = asyncHandler(async (req, res) => {
  const invoices = await Invoice.find({ studentId: req.user.userId })
    .populate("gigId", "title")
    .populate("employerId", "name profile.companyName")
    .populate("milestoneId", "title")
    .sort({ createdAt: -1 })
    .lean();

  // Calculate summary totals
  const summary = invoices.reduce(
    (acc, invoice) => {
      acc.totalGross += invoice.grossAmount;
      acc.totalCommission += invoice.platformCommission;
      acc.totalTax += invoice.taxAmount;
      acc.totalNet += invoice.netAmount;
      return acc;
    },
    { totalGross: 0, totalCommission: 0, totalTax: 0, totalNet: 0 }
  );

  res.json({ invoices, summary });
});

// 23101106-Automated Invoicing: streams the PDF. The access check keeps one party from reading
// the other party's invoice.
const downloadInvoicePDF = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, "Invalid invoice id.");
  }

  const invoice = await Invoice.findById(id);
  if (!invoice) {
    throw new HttpError(404, "Invoice not found.");
  }

  // Verify the user has access to this invoice
  if (
    String(invoice.employerId) !== req.user.userId &&
    String(invoice.studentId) !== req.user.userId
  ) {
    throw new HttpError(403, "You do not have permission to access this invoice.");
  }

  const doc = await generateInvoicePDF(invoice);

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${invoice.invoiceNumber}.pdf"`
  );

  doc.pipe(res);
  doc.end();
});

module.exports = {
  getEmployerInvoices,
  getStudentLedger,
  downloadInvoicePDF,
};
