// Offline tests (no database) for MODULE 3 / FEATURE 5:
// commission split, contract schedule resolution, the payment gateway adapter,
// and the wallet / withdrawal model rules.
const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
// Keep the commission rate deterministic for the assertions below.
process.env.PLATFORM_COMMISSION_RATE = "0.1";

const {
  COMMISSION_RATE,
  PAYMENT_STATUSES,
  MIN_WITHDRAWAL_AMOUNT,
  splitPayment,
} = require("../constants/payments");
const { minorToAmount, pickScheduleItem } = require("../services/milestoneSchedule");
const { mockGateway, createCheckout, activeProvider } = require("../services/paymentGateway");
const { resolvePayoutDestination } = require("../services/walletService");
const Payment = require("../models/Payment");
const Wallet = require("../models/Wallet");
const WalletTransaction = require("../models/WalletTransaction");
const Withdrawal = require("../models/Withdrawal");

test("platform commission is 10% by default and the student receives the rest", () => {
  assert.equal(COMMISSION_RATE, 0.1);

  const split = splitPayment(5000);
  assert.equal(split.gross, 5000);
  assert.equal(split.commission, 500);
  assert.equal(split.net, 4500);
  assert.equal(split.gross, split.commission + split.net);
});

test("the commission split never loses or invents money", () => {
  for (const amount of [1, 7, 999.99, 1234.56, 100000]) {
    const split = splitPayment(amount);
    assert.equal(Math.round((split.commission + split.net) * 100) / 100, split.gross, `amount ${amount}`);
    assert.ok(split.net >= 0);
  }
});

test("a custom commission rate is honoured", () => {
  const split = splitPayment(2000, 0.25);
  assert.equal(split.commission, 500);
  assert.equal(split.net, 1500);
});

test("splitPayment rejects a negative or non-numeric amount", () => {
  assert.throws(() => splitPayment(-1), /valid non-negative/);
  assert.throws(() => splitPayment("lots"), /valid non-negative/);
});

test("contract schedule amounts are converted from minor units", () => {
  assert.equal(minorToAmount(500000), 5000);
  assert.equal(minorToAmount(1234), 12.34);
  assert.equal(minorToAmount(0), 0);
  assert.equal(minorToAmount(undefined), 0);
});

test("a milestone is paid by its matching schedule title first", () => {
  const schedule = [
    { title: "Wireframes", amountMinor: 100000 },
    { title: "Frontend build", amountMinor: 250000 },
  ];

  const byTitle = pickScheduleItem(schedule, { title: "frontend BUILD", sequence: 1 });
  assert.equal(byTitle.title, "Frontend build");
  assert.equal(minorToAmount(byTitle.amountMinor), 2500);
});

test("without a title match the stage sequence picks the schedule row", () => {
  const schedule = [
    { title: "Stage one", amountMinor: 100000 },
    { title: "Stage two", amountMinor: 300000 },
  ];

  assert.equal(pickScheduleItem(schedule, { title: "Design pass", sequence: 2 }).title, "Stage two");
  assert.equal(pickScheduleItem(schedule, { title: "Design pass", sequence: 9 }), null);
  assert.equal(pickScheduleItem([], { title: "Anything", sequence: 1 }), null);
});

test("the mock gateway approves immediately and reports a reference", async () => {
  assert.equal(activeProvider(), "mock");

  const payment = { _id: new mongoose.Types.ObjectId(), amount: 5000, currency: "BDT", studentId: new mongoose.Types.ObjectId() };
  const checkout = await mockGateway.createCheckout({ payment });

  assert.equal(checkout.provider, "mock");
  assert.equal(checkout.autoConfirm, true);
  assert.equal(checkout.status, "succeeded");
  assert.match(checkout.reference, /^SIM-/);
  assert.match(checkout.checkoutUrl, /\/wallet/);

  const verification = await mockGateway.verifyPayment(checkout.reference);
  assert.equal(verification.status, "succeeded");
  assert.equal(verification.reference, checkout.reference);
});

test("a gateway without credentials refuses instead of pretending to charge", async () => {
  const payment = { _id: new mongoose.Types.ObjectId(), amount: 5000, currency: "BDT", studentId: new mongoose.Types.ObjectId() };

  await assert.rejects(() => createCheckout({ payment, provider: "stripe" }), /not configured/i);
  await assert.rejects(() => createCheckout({ payment, provider: "sslcommerz" }), /not configured/i);
  await assert.rejects(() => createCheckout({ payment, provider: "nonsense" }), /Unknown payment gateway/i);
});

test("payment records accept the gateway statuses and reject unknown ones", async () => {
  const base = {
    type: "milestone",
    milestoneId: new mongoose.Types.ObjectId(),
    applicationId: new mongoose.Types.ObjectId(),
    gigId: new mongoose.Types.ObjectId(),
    studentId: new mongoose.Types.ObjectId(),
    employerId: new mongoose.Types.ObjectId(),
    amount: 5000,
  };

  assert.ok(PAYMENT_STATUSES.includes("Processing"));
  await assert.doesNotReject(new Payment({ ...base, status: "Processing" }).validate());
  await assert.doesNotReject(new Payment({ ...base, status: "Failed" }).validate());
  assert.ok(await new Payment({ ...base, status: "Releasing" }).validate().then(() => null, (error) => error.errors.status));
});

test("a wallet starts empty and cannot hold a negative balance", async () => {
  const wallet = new Wallet({ userId: new mongoose.Types.ObjectId() });
  await assert.doesNotReject(wallet.validate());
  assert.equal(wallet.availableBalance, 0);
  assert.equal(wallet.pendingBalance, 0);
  assert.equal(wallet.currency, "BDT");

  assert.ok(await new Wallet({ userId: new mongoose.Types.ObjectId(), availableBalance: -5 }).validate()
    .then(() => null, (error) => error.errors.availableBalance));
});

test("wallet transactions record a running balance and a known type", async () => {
  const valid = {
    walletId: new mongoose.Types.ObjectId(),
    userId: new mongoose.Types.ObjectId(),
    type: "payment_credit",
    amount: 4500,
    grossAmount: 5000,
    commissionAmount: 500,
    balanceAfter: 4500,
  };

  await assert.doesNotReject(new WalletTransaction(valid).validate());
  assert.ok(await new WalletTransaction({ ...valid, type: "gift" }).validate()
    .then(() => null, (error) => error.errors.type));
  assert.ok(await new WalletTransaction({ ...valid, balanceAfter: undefined }).validate()
    .then(() => null, (error) => error.errors.balanceAfter));
});

test("one wallet credit per payment is enforced by a unique index", () => {
  const indexes = WalletTransaction.schema.indexes();
  const creditIndex = indexes.find(([fields, options]) =>
    fields.paymentId === 1 && fields.type === 1 && options?.unique
  );

  assert.ok(creditIndex, "payment_credit must be unique per payment so release retries are idempotent");
});

test("withdrawals require a known method, an amount and a status", async () => {
  const base = {
    userId: new mongoose.Types.ObjectId(),
    amount: 1500,
    method: "mobile_wallet",
    provider: "bKash",
    accountHolder: "Student Name",
    accountNumber: "01712345678",
  };

  await assert.doesNotReject(new Withdrawal(base).validate());
  assert.ok(await new Withdrawal({ ...base, method: "cheque" }).validate()
    .then(() => null, (error) => error.errors.method));
  assert.ok(await new Withdrawal({ ...base, status: "Lost" }).validate()
    .then(() => null, (error) => error.errors.status));
});

test("payout destinations come from the request or the saved profile", () => {
  const user = {
    profile: {
      payoutDetails: {
        method: "bank",
        provider: "BRAC Bank",
        accountHolder: "Test Student",
        accountNumber: "1234567890",
        routingNumber: "060261726",
      },
    },
  };

  assert.deepEqual(resolvePayoutDestination(user), {
    method: "bank",
    provider: "BRAC Bank",
    accountHolder: "Test Student",
    accountNumber: "1234567890",
    routingNumber: "060261726",
  });

  assert.throws(() => resolvePayoutDestination({ profile: { payoutDetails: {} } }), /payout details/i);
  assert.throws(() => resolvePayoutDestination({}, { method: "cheque", provider: "x", accountHolder: "y", accountNumber: "1" }), /bank or mobile wallet/i);
});

test("the minimum withdrawal is a positive number", () => {
  assert.ok(MIN_WITHDRAWAL_AMOUNT > 0);
});
