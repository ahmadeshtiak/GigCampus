// ============================================================
// MODULE 3 / FEATURE 5: milestone payments, platform commission and wallet.
// Every money rule lives here so the API, the tests and the UI agree.
// ============================================================

// Commission the platform keeps from each released milestone payment.
// Override with PLATFORM_COMMISSION_RATE=0.12 in .env.
const DEFAULT_COMMISSION_RATE = 0.1;

const readCommissionRate = () => {
  const raw = Number(process.env.PLATFORM_COMMISSION_RATE);

  if (!Number.isFinite(raw) || raw < 0 || raw > 0.5) return DEFAULT_COMMISSION_RATE;

  return raw;
};

const COMMISSION_RATE = readCommissionRate();

// Supported payment gateways. "mock" is the built-in simulator that needs no credentials;
// the others only work once their credentials are present in .env.
const GATEWAY_PROVIDERS = ["mock", "sslcommerz", "stripe", "bkash"];

const DEFAULT_GATEWAY = GATEWAY_PROVIDERS.includes(process.env.PAYMENT_GATEWAY)
  ? process.env.PAYMENT_GATEWAY
  : "mock";

// Payment statuses. The first three are the original manual flow; Processing/Failed were
// added for gateway-driven automatic release.
const PAYMENT_STATUSES = [
  "Pending",
  "Processing",
  "Failed",
  "Sent",
  "Student Confirmed",
  "Paid",
];

// Withdrawal rules.
const WITHDRAWAL_METHODS = ["bank", "mobile_wallet"];

const readMinimumWithdrawal = () => {
  const raw = Number(process.env.MIN_WITHDRAWAL_AMOUNT);

  return Number.isFinite(raw) && raw > 0 ? raw : 500;
};

const MIN_WITHDRAWAL_AMOUNT = readMinimumWithdrawal();

const WITHDRAWAL_STATUSES = ["Pending", "Processing", "Paid", "Rejected"];

// Splits a gross payment into the platform's commission and the student's net amount.
// Amounts are whole currency units (BDT), so the commission is rounded down and the
// student always receives gross - commission.
const splitPayment = (grossAmount, rate = COMMISSION_RATE) => {
  const gross = Number(grossAmount);

  if (!Number.isFinite(gross) || gross < 0) {
    throw new Error("Payment amount must be a valid non-negative number.");
  }

  const safeRate = Number.isFinite(rate) && rate >= 0 && rate <= 0.5 ? rate : DEFAULT_COMMISSION_RATE;
  const grossRounded = Math.round(gross * 100) / 100;
  const commission = Math.round(grossRounded * safeRate * 100) / 100;
  const net = Math.round((grossRounded - commission) * 100) / 100;

  return { gross: grossRounded, commission, net, rate: safeRate };
};

module.exports = {
  COMMISSION_RATE,
  DEFAULT_COMMISSION_RATE,
  GATEWAY_PROVIDERS,
  DEFAULT_GATEWAY,
  PAYMENT_STATUSES,
  WITHDRAWAL_METHODS,
  WITHDRAWAL_STATUSES,
  MIN_WITHDRAWAL_AMOUNT,
  splitPayment,
};
