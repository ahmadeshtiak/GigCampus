const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const User = require("../models/User");
const CV = require("../models/CV");
const LedgerEntry = require("../models/LedgerEntry");
const Payment = require("../models/Payment");
const Milestone = require("../models/Milestone");

test("user roles include admin while password remains optional for configured providers", async () => {
  const admin = new User({ name: "Admin", email: "admin@example.com", role: "admin", password: "password123" });
  await assert.doesNotReject(admin.validate());
  const phoneAccount = new User({ name: "Phone User", email: "phone@example.com", phone: "+8801712345678", authProvider: "phone" });
  await assert.doesNotReject(phoneAccount.validate());
});

test("CV image and arbitrary titled content sections validate", async () => {
  const cv = new CV({
    userId: new mongoose.Types.ObjectId(),
    personalInfo: { fullName: "Student", photo: "data:image/png;base64,aGVsbG8=" },
    customSections: [{ title: "Work Experience", content: "Built software." }],
  });
  await assert.doesNotReject(cv.validate());
  assert.equal(cv.customSections[0].title, "Work Experience");
});

test("milestone tasks support subtasks and negotiated payment amounts", async () => {
  const milestone = new Milestone({
    title: "Design handoff",
    description: "Deliver approved design files.",
    dueDate: new Date(),
    paymentAmount: 2500,
    subtasks: [{ title: "Prepare wireframes" }, { title: "Review colors" }],
    applicationId: new mongoose.Types.ObjectId(),
    gigId: new mongoose.Types.ObjectId(),
    studentId: new mongoose.Types.ObjectId(),
    employerId: new mongoose.Types.ObjectId(),
  });
  await assert.doesNotReject(milestone.validate());
  assert.equal(milestone.subtasks.length, 2);
});

test("payment records accept only the staged payment statuses and require monthly periods", async () => {
  const base = {
    type: "monthly",
    periodStart: new Date("2026-01-01T00:00:00Z"),
    periodEnd: new Date("2026-02-01T00:00:00Z"),
    applicationId: new mongoose.Types.ObjectId(),
    gigId: new mongoose.Types.ObjectId(),
    studentId: new mongoose.Types.ObjectId(),
    employerId: new mongoose.Types.ObjectId(),
    amount: 1200,
  };
  await assert.doesNotReject(new Payment(base).validate());
  assert.ok(await new Payment({ ...base, status: "Transferred" }).validate().then(() => null, (error) => error.errors.status));
  assert.ok(await new Payment({ ...base, periodEnd: undefined }).validate().then(() => null, (error) => error.errors.periodEnd));
});

test("ledger records require a payment reference and receipt parties", async () => {
  const id = () => new mongoose.Types.ObjectId();
  const valid = new LedgerEntry({
    receiptNumber: "GC-20261218-ABC12345",
    milestoneId: id(),
    applicationId: id(),
    gigId: id(),
    employerId: id(),
    studentId: id(),
    amount: 1200,
    paymentReference: "BANK-REF-001",
    description: "Approved work",
    receiptSnapshot: { sellerName: "Student", buyerName: "Small Business", studentName: "Student" },
  });
  await assert.doesNotReject(valid.validate());
  const missingReference = new LedgerEntry({ ...valid.toObject(), paymentReference: "" });
  assert.ok(await missingReference.validate().then(() => null, (error) => error.errors.paymentReference));
});
