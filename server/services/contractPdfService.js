// MODULE 3 / FEATURE 3
// Signature Validation and Contract PDF Generation [23101024]
//add new field 1 - Add Project Location field 1-4 + database server-models-contract.js +pdf server-services-contractpdfservice

const PDFDocument = require("pdfkit");
const { PNG } = require("pngjs");
const jpeg = require("jpeg-js");

const HttpError = require("../utils/httpError");

const MAX_UPLOAD_SIZE = 2 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 2000;
const MAX_PDF_SIZE = 12 * 1024 * 1024;

const PNG_HEADER = Buffer.from([
  137, 80, 78, 71, 13, 10, 26, 10,
]);

// ============================================================
// SIGNATURE IMAGE VALIDATION [23101024]
// ============================================================

// Rejects excessively large image dimensions.
function validateDimensions(width, height) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > MAX_IMAGE_DIMENSION ||
    height > MAX_IMAGE_DIMENSION
  ) {
    throw new Error("Unsupported image dimensions.");
  }
}

// Validates PNG and JPEG image content rather than trusting
// only the uploaded filename or browser-provided MIME type.
//
// All accepted signatures are converted into PNG images.
function normalizeSignature(buffer) {
  if (
    !Buffer.isBuffer(buffer) ||
    buffer.length === 0 ||
    buffer.length > MAX_UPLOAD_SIZE
  ) {
    throw new HttpError(
      400,
      "Upload a signature image smaller than 2 MB."
    );
  }

  try {
    let image;

    const isPng =
      buffer.length >= 24 &&
      buffer.subarray(0, 8).equals(PNG_HEADER);

    const isJpeg =
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;

    if (isPng) {
      // Check PNG dimensions before decoding.
      validateDimensions(
        buffer.readUInt32BE(16),
        buffer.readUInt32BE(20)
      );

      image = PNG.sync.read(buffer, {
        checkCRC: true,
      });

    } else if (isJpeg) {
      // Limit JPEG decoding memory and image resolution.
      image = jpeg.decode(buffer, {
        useTArray: true,
        maxResolutionInMP: 4,
        maxMemoryUsageInMB: 64,
      });

    } else {
      throw new Error("Unsupported image format.");
    }

    validateDimensions(
      image.width,
      image.height
    );

    // Normalize both image formats into PNG.
    const normalized = PNG.sync.write({
      width: image.width,
      height: image.height,
      data: Buffer.from(image.data),
    });

    if (normalized.length > 5 * 1024 * 1024) {
      throw new Error("Normalized image is too large.");
    }

    return normalized;

  } catch {
    throw new HttpError(
      400,
      "Upload a valid PNG or JPEG signature image with dimensions up to 2000 × 2000."
    );
  }
}

// ============================================================
// PDF FORMATTING HELPERS [23101024]
// ============================================================

// Converts integer poisha into a readable BDT amount.
function formatAmount(amountMinor) {
  const value = BigInt(amountMinor);

  const taka = value / 100n;

  const poisha = (value % 100n)
    .toString()
    .padStart(2, "0");

  return `BDT ${taka}.${poisha}`;
}

// Formats contract dates consistently.
function formatDate(value) {
  return new Date(value)
    .toISOString()
    .slice(0, 10);
}

// Adds a heading to a PDF section.
function sectionHeading(doc, title) {
  doc.moveDown();

  doc
    .font("Helvetica-Bold")
    .fontSize(13)
    .fillColor("#4338CA")
    .text(title);

  doc.moveDown(0.4);

  doc
    .font("Helvetica")
    .fontSize(11)
    .fillColor("#222222");
}

// Adds a signature and its confirmation timestamp.
function addSignature(
  doc,
  label,
  name,
  image,
  confirmedAt
) {
  // Prevents the signature from being split across pages.
  const bottom =
    doc.page.height -
    doc.page.margins.bottom;

  if (doc.y + 155 > bottom) {
    doc.addPage();
  }

  sectionHeading(doc, label);

  doc.text(name);

  doc.text(
    `Confirmed: ${new Date(
      confirmedAt
    ).toISOString()}`
  );

  doc.moveDown(0.5);

  const imageX = doc.x;
  const imageY = doc.y;

  doc.image(image, imageX, imageY, {
    fit: [210, 85],
  });

  doc.x = imageX;
  doc.y = imageY + 95;
}

// ============================================================
// FINAL CONTRACT PDF GENERATION [23101024]
// ============================================================

// Generates a PDF from the saved contract revision.
// Both signature images and confirmation timestamps are included.
function generateContractPdf({
  contract,
  employerName,
  studentName,
  employerImage,
  studentImage,
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 50,

      info: {
        Title: "GigCampus Digital Contract",
        Author: "GigCampus",
      },
    });

    const chunks = [];

    // Collect the PDF into memory for MongoDB storage.
    doc.on("data", (chunk) => {
      chunks.push(chunk);
    });

    doc.on("error", reject);

    doc.on("end", () => {
      const pdf = Buffer.concat(chunks);

      if (pdf.length > MAX_PDF_SIZE) {
        return reject(
          new Error("Generated PDF is too large.")
        );
      }

      resolve(pdf);
    });

    try {
      // Document heading.
      doc
        .font("Helvetica-Bold")
        .fontSize(24)
        .fillColor("#4338CA")
        .text("GigCampus");

      doc
        .fontSize(18)
        .fillColor("#222222")
        .text("Digital Contract");

      doc.moveDown();

      doc
        .font("Helvetica")
        .fontSize(10)
        .text(`Contract ID: ${contract._id}`)
        .text(`Revision: ${contract.revision}`);

      // Contract participants.
      sectionHeading(doc, "Contract Participants");

      doc.text(`Employer: ${employerName}`);
      doc.text(`Student: ${studentName}`);

      // Project information.
      sectionHeading(doc, "Project Details");

      doc
        .font("Helvetica-Bold")
        .text(contract.projectTitle);

      doc
        .font("Helvetica")
        .text(contract.projectDetails);

      // //Add Project Location field 6
      /*
      doc
        .font("Helvetica")
        .text(`Project Location: ${contract.projectLocation || "Not specified"}`);
      */

      // Financial agreement.
      sectionHeading(doc, "Payment and Deadline");

      doc.text(
        `Total amount: ${formatAmount(
          contract.totalAmountMinor
        )}`
      );

      doc.text(
        `Project deadline: ${formatDate(
          contract.deadline
        )}`
      );

      // Individual scheduled payments.
      sectionHeading(doc, "Payment Schedule");

      if (!contract.paymentSchedule.length) {
        doc.text("No scheduled payments.");
      }

      contract.paymentSchedule.forEach(
        (payment, index) => {
          doc.text(
            `${index + 1}. ${payment.title}`
          );

          //add a new field in payment 9
          //doc.text(`Payment Note: ${payment.note || "None"}`);

          doc.text(
            `Amount: ${formatAmount(
              payment.amountMinor
            )}`
          );

          doc.text(
            `Due date: ${formatDate(
              payment.dueDate
            )}`
          );

          doc.moveDown(0.5);
        }
      );

      // Saved contract terms.
      sectionHeading(doc, "Terms and Conditions");

      doc.text(contract.terms);

      // Include both handwritten signatures.
      addSignature(
        doc,
        "Employer Signature",
        employerName,
        employerImage,
        contract.employerSignature.confirmedAt
      );

      addSignature(
        doc,
        "Student Signature",
        studentName,
        studentImage,
        contract.studentSignature.confirmedAt
      );

      doc.moveDown();

      doc
        .font("Helvetica")
        .fontSize(9)
        .fillColor("#666666")
        .text(
          "This document was electronically generated by GigCampus after both parties confirmed the same contract revision."
        );

      doc.end();

    } catch (error) {
      reject(error);
      doc.destroy();
    }
  });
}

module.exports = {
  normalizeSignature,
  generateContractPdf,
};