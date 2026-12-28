// ============================================================
// MODULE 3 / FEATURE 5: milestone amounts come from the agreed contract.
// The digital contract stores a payment schedule (amounts in minor units, e.g. poisha).
// When a milestone is approved, its payable amount is taken from that schedule — by
// title first, then by stage order — and only falls back to the employer's own
// milestone amount when no finalized contract schedule exists.
// ============================================================
const Contract = require("../models/Contract");

const MINOR_UNITS_PER_UNIT = 100;

// Converts a contract schedule amount (minor units) into whole currency units.
const minorToAmount = (amountMinor) => {
  const minor = Number(amountMinor);

  if (!Number.isFinite(minor) || minor <= 0) return 0;

  return Math.round((minor / MINOR_UNITS_PER_UNIT) * 100) / 100;
};

const normalizeTitle = (title) => String(title || "").trim().toLowerCase().replace(/\s+/g, " ");

// Picks the schedule row that pays for this milestone.
// 1. A row whose title matches the milestone title.
// 2. The row at the milestone's stage position (sequence - 1).
// Returns null when the schedule is empty or the position does not exist.
const pickScheduleItem = (paymentSchedule = [], milestone = {}) => {
  const rows = Array.isArray(paymentSchedule) ? paymentSchedule : [];
  if (rows.length === 0) return null;

  const wantedTitle = normalizeTitle(milestone.title);
  if (wantedTitle) {
    const byTitle = rows.find((row) => normalizeTitle(row.title) === wantedTitle);
    if (byTitle) return byTitle;
  }

  const sequence = Number(milestone.sequence);
  if (Number.isFinite(sequence) && sequence >= 1 && sequence <= rows.length) {
    return rows[sequence - 1];
  }

  return null;
};

// The contract that governs this milestone's payment, if any.
const findContractForMilestone = async (milestone) => {
  if (!milestone?.applicationId) return null;

  const contracts = await Contract.find({
    applicationId: milestone.applicationId,
  })
    .select("status paymentSchedule applicationId")
    .sort({ updatedAt: -1, createdAt: -1 })
    .lean();

  if (contracts.length === 0) return null;

  return contracts.find((contract) => contract.status === "Finalized")
    || contracts.find((contract) => (contract.paymentSchedule || []).length > 0)
    || null;
};

// Resolves what a milestone should actually pay.
// Returns { amount, source, scheduleItem, contract } where source is
// "contract" when the finalized contract schedule decided the amount.
const resolveMilestoneAmount = async (milestone) => {
  const fallbackAmount = Number(milestone?.paymentAmount);
  const fallback = {
    amount: Number.isFinite(fallbackAmount) && fallbackAmount > 0 ? fallbackAmount : 0,
    source: "milestone",
    scheduleItem: null,
    contract: null,
  };

  if (!milestone?._id) return fallback;

  const contract = await findContractForMilestone(milestone);
  if (!contract) return fallback;

  const scheduleItem = pickScheduleItem(contract.paymentSchedule, milestone);
  const amount = scheduleItem ? minorToAmount(scheduleItem.amountMinor) : 0;

  if (amount <= 0) return { ...fallback, contract };

  return { amount, source: "contract", scheduleItem, contract };
};

module.exports = {
  MINOR_UNITS_PER_UNIT,
  minorToAmount,
  pickScheduleItem,
  findContractForMilestone,
  resolveMilestoneAmount,
};
