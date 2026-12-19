// MODULE 3 / FEATURE 3
// Signature and PDF Service Tests [23101024]

const test = require("node:test");
const assert = require("node:assert/strict");

const { PNG } = require("pngjs");

const {
  normalizeSignature,
  generateContractPdf,
} = require("../services/contractPdfService");

// Creates a small sample image for isolated testing.
function createTestSignature() {
  const image = new PNG({
    width: 20,
    height: 10,
  });

  // Fill the image with opaque white pixels.
  image.data.fill(255);

  return PNG.sync.write(image);
}

// Confirm that valid PNG signatures can be normalized.
test("accepts a valid PNG signature", () => {
  const result = normalizeSignature(
    createTestSignature()
  );

  const decoded = PNG.sync.read(result);

  assert.equal(decoded.width, 20);
  assert.equal(decoded.height, 10);
});

// Confirm that non-image files are rejected.
test("rejects invalid signature content", () => {
  assert.throws(
    () =>
      normalizeSignature(
        Buffer.from("not an image")
      ),

    (error) => error.status === 400
  );
});

// Confirm that oversized uploads are rejected.
test("rejects signature files over 2 MB", () => {
  const oversized = Buffer.alloc(
    2 * 1024 * 1024 + 1
  );

  assert.throws(
    () => normalizeSignature(oversized),

    (error) => error.status === 400
  );
});

// Test PDF generation using sample contract data.
test("generates a signed contract PDF", async () => {
  const signature = createTestSignature();

  const contract = {
    _id: "sample-contract",

    revision: 1,

    projectTitle: "Responsive website",

    projectDetails:
      "Develop a responsive website for the employer.",

    totalAmountMinor: 500000,

    deadline: new Date("2027-01-30"),

    terms:
      "Deliver the agreed project files.",

    paymentSchedule: [
      {
        title: "Final payment",

        amountMinor: 500000,

        dueDate: new Date("2027-01-30"),
      },
    ],

    employerSignature: {
      confirmedAt: new Date(),
    },

    studentSignature: {
      confirmedAt: new Date(),
    },
  };

  const pdf = await generateContractPdf({
    contract,

    employerName: "Demo Employer",

    studentName: "Demo Student",

    employerImage: signature,

    studentImage: signature,
  });

  assert.ok(Buffer.isBuffer(pdf));

  // Standard PDF documents begin with this identifier.
  assert.equal(
    pdf.subarray(0, 5).toString(),
    "%PDF-"
  );
});