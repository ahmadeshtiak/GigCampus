const test = require("node:test");
const assert = require("node:assert/strict");
const { getCompletedMonthlyPeriods } = require("../utils/monthlyPaymentSchedule");

test("monthly payments become due only after each full hire anniversary", () => {
  const hiredAt = new Date("2026-01-15T10:00:00.000Z");
  assert.deepEqual(getCompletedMonthlyPeriods(hiredAt, new Date("2026-02-15T09:59:59.999Z")), []);
  const periods = getCompletedMonthlyPeriods(hiredAt, new Date("2026-03-16T00:00:00.000Z"));
  assert.equal(periods.length, 2);
  assert.equal(periods[0].periodStart.toISOString(), "2026-01-15T10:00:00.000Z");
  assert.equal(periods[0].periodEnd.toISOString(), "2026-02-15T10:00:00.000Z");
  assert.equal(periods[1].periodEnd.toISOString(), "2026-03-15T10:00:00.000Z");
});

test("month anniversaries clamp short months without losing the original billing day", () => {
  const periods = getCompletedMonthlyPeriods(
    new Date("2026-01-31T00:00:00.000Z"),
    new Date("2026-03-31T00:00:00.000Z")
  );
  assert.equal(periods[0].periodEnd.toISOString(), "2026-02-28T00:00:00.000Z");
  assert.equal(periods[1].periodStart.toISOString(), "2026-02-28T00:00:00.000Z");
  assert.equal(periods[1].periodEnd.toISOString(), "2026-03-31T00:00:00.000Z");
});
