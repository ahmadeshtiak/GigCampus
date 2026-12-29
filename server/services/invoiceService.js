// 23101106-Automated Invoicing — MODULE 3 / FEATURE 7. The invoice engine. Three jobs:
//   generateInvoiceNumber  -> builds "INV-2026-0001"
//   createInvoiceForMilestone -> makes the MongoDB Invoice row when a milestone payment releases
//   generateInvoicePDF     -> draws the downloadable A4 tax receipt with pdfkit
// Everything about the money (commission %, the layout of the PDF) is in this one file.
const PDFDocument = require("pdfkit");
const Invoice = require("../models/Invoice");
const Milestone = require("../models/Milestone");
const Gig = require("../models/Gig");
const User = require("../models/User");
const LedgerEntry = require("../models/LedgerEntry");

// 23101106-Automated Invoicing: change this ONE number to change the platform's cut everywhere
// on the invoice page (gross 1000 -> commission 100 -> net 900).
// Platform commission rate (10% by default, can be configured)
const PLATFORM_COMMISSION_RATE = 0.10;

// Generate unique invoice number.
// NOTE: countDocuments() must be awaited — without it the number became
// "INV-2026-Invoice.countDocuments(...)1" and every later invoice hit a duplicate key.
async function generateInvoiceNumber() {
  const year = new Date().getFullYear();
  const count = await Invoice.countDocuments({ invoiceNumber: new RegExp(`^INV-${year}-`) });
  const sequence = (count + 1).toString().padStart(4, "0");
  return `INV-${year}-${sequence}`;
}

// 23101106-Automated Invoicing: called from milestoneController when an employer approves a
// milestone (the payment release). This is the moment the tax receipt is born.
// Create invoice for a milestone payment
async function createInvoiceForMilestone(milestone, { grossAmount: releasedGross } = {}) {
  const gig = await Gig.findById(milestone.gigId).select("title currency");
  const employer = await User.findById(milestone.employerId).select("name profile");
  const student = await User.findById(milestone.studentId).select("name profile");

  if (!gig || !employer || !student) {
    throw new Error("Failed to fetch invoice details");
  }

  // One invoice per milestone stage: a retried release must not invoice twice.
  const existing = await Invoice.findOne({ milestoneId: milestone._id });
  if (existing) return existing;

  // The paid amount is whatever the release decided (contract schedule or milestone amount).
  const grossAmount = Number(releasedGross || milestone.paymentAmount);
  const platformCommission = Math.round(grossAmount * PLATFORM_COMMISSION_RATE);
  const taxAmount = 0; // Default to 0 unless configured
  const netAmount = grossAmount - platformCommission - taxAmount;

  const invoiceNumber = await generateInvoiceNumber();

  const invoice = await Invoice.create({
    invoiceNumber,
    contractId: null, // Will be linked if contract exists
    milestoneId: milestone._id,
    employerId: milestone.employerId,
    studentId: milestone.studentId,
    gigId: milestone.gigId,
    grossAmount,
    platformCommission,
    taxAmount,
    netAmount,
    currency: gig.currency || "BDT",
    paymentDate: new Date(),
    status: "paid",
    description: `Milestone: ${milestone.title} - ${gig.title}`,
  });

  return invoice;
}

// 23101106-Automated Invoicing: the PDF itself. Each doc.text(...) line is ONE line on the paper,
// so to add a new field to the receipt you copy one of these lines and change the y coordinate.
// Generate PDF invoice
async function generateInvoicePDF(invoice) {
  const doc = new PDFDocument({ margin: 50, size: "A4" });
  const gig = await Gig.findById(invoice.gigId).select("title currency");
  const employer = await User.findById(invoice.employerId).select("name profile");
  const student = await User.findById(invoice.studentId).select("name profile");

  // Helper to format currency
  const formatMoney = (amount) => {
    return `${invoice.currency} ${Number(amount).toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Helper to format date
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString("en-BD", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  // Header
  doc.fontSize(24).font("Helvetica-Bold").fillColor("#1e40af").text("GigCampus", 50, 50);
  doc.fontSize(10).font("Helvetica").fillColor("#64748b").text("Digital Talent Platform", 50, 78);

  // Invoice title
  doc.fontSize(18).font("Helvetica-Bold").fillColor("#1e293b").text("TAX INVOICE / RECEIPT", 50, 120);

  // Invoice details
  doc.fontSize(10).font("Helvetica").fillColor("#64748b");
  doc.text(`Invoice Number: ${invoice.invoiceNumber}`, 50, 150);
  doc.text(`Date: ${formatDate(invoice.paymentDate)}`, 50, 165);
  doc.text(`Status: ${invoice.status.toUpperCase()}`, 50, 180);

  // Company info (GigCampus)
  doc.fontSize(12).font("Helvetica-Bold").fillColor("#1e293b").text("From:", 350, 120);
  doc.fontSize(10).font("Helvetica").fillColor("#64748b").text("GigCampus Platform", 350, 138);
  doc.text("Dhaka, Bangladesh", 350, 153);
  doc.text("support@gigcampus.local", 350, 168);

  // Employer info (Bill to)
  doc.fontSize(12).font("Helvetica-Bold").fillColor("#1e293b").text("Bill To:", 50, 210);
  doc.fontSize(10).font("Helvetica").fillColor("#64748b").text(employer?.profile?.companyName || employer?.name || "Employer", 50, 228);
  if (employer?.profile?.businessAddress) {
    doc.text(employer.profile.businessAddress, 50, 243);
  }
  if (employer?.profile?.taxId) {
    doc.text(`Tax ID/BIN: ${employer.profile.taxId}`, 50, 258);
  }

  // Student info (Supplier)
  doc.fontSize(12).font("Helvetica-Bold").fillColor("#1e293b").text("Supplier:", 350, 210);
  doc.fontSize(10).font("Helvetica").fillColor("#64748b").text(student?.name || "Student", 350, 228);
  if (student?.profile?.location) {
    doc.text(student.profile.location, 350, 243);
  }
  if (student?.profile?.taxId) {
    doc.text(`Tax ID/TIN: ${student.profile.taxId}`, 350, 258);
  }

  // Line separator
  doc.moveTo(50, 280).lineTo(545, 280).strokeColor("#e2e8f0").lineWidth(1).stroke();

  // Invoice items
  doc.fontSize(12).font("Helvetica-Bold").fillColor("#1e293b").text("Description", 50, 300);
  doc.text("Amount", 450, 300, { align: "right" });

  doc.fontSize(10).font("Helvetica").fillColor("#64748b");
  doc.text(invoice.description, 50, 320);
  doc.text(formatMoney(invoice.grossAmount), 450, 320, { align: "right" });

  // Line separator
  doc.moveTo(50, 345).lineTo(545, 345).strokeColor("#e2e8f0").lineWidth(1).stroke();

  // Summary
  const startY = 370;
  doc.fontSize(10).font("Helvetica").fillColor("#64748b");
  doc.text("Gross Amount:", 350, startY);
  doc.text(formatMoney(invoice.grossAmount), 450, startY, { align: "right" });

  doc.text("Platform Commission:", 350, startY + 18);
  doc.text(`-${formatMoney(invoice.platformCommission)}`, 450, startY + 18, { align: "right" });

  if (invoice.taxAmount > 0) {
    doc.text("Tax:", 350, startY + 36);
    doc.text(`-${formatMoney(invoice.taxAmount)}`, 450, startY + 36, { align: "right" });
  }

  const totalY = invoice.taxAmount > 0 ? startY + 54 : startY + 36;
  doc.fontSize(12).font("Helvetica-Bold").fillColor("#1e293b");
  doc.text("Net Amount:", 350, totalY);
  doc.text(formatMoney(invoice.netAmount), 450, totalY, { align: "right" });

  // Footer
  doc.fontSize(8).font("Helvetica").fillColor("#94a3b8");
  doc.text("This is a computer-generated invoice. For accounting purposes only.", 50, 750, { align: "center" });
  doc.text("GigCampus acts as a payment facilitator. Confirm tax treatment with your accountant.", 50, 762, { align: "center" });

  return doc;
}

module.exports = {
  generateInvoiceNumber,
  createInvoiceForMilestone,
  generateInvoicePDF,
};
