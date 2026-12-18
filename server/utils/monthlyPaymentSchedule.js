function monthAnniversary(start, monthOffset) {
  const month = start.getUTCMonth() + monthOffset;
  const year = start.getUTCFullYear() + Math.floor(month / 12);
  const normalizedMonth = ((month % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, normalizedMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(
    year,
    normalizedMonth,
    Math.min(start.getUTCDate(), lastDay),
    start.getUTCHours(),
    start.getUTCMinutes(),
    start.getUTCSeconds(),
    start.getUTCMilliseconds()
  ));
}

function getCompletedMonthlyPeriods(hiredAt, now = new Date()) {
  const start = new Date(hiredAt);
  const current = new Date(now);
  if (Number.isNaN(start.getTime()) || Number.isNaN(current.getTime())) return [];

  const periods = [];
  for (let month = 1; ; month += 1) {
    const periodEnd = monthAnniversary(start, month);
    if (periodEnd > current) break;
    periods.push({
      periodStart: monthAnniversary(start, month - 1),
      periodEnd,
    });
  }
  return periods;
}

module.exports = { getCompletedMonthlyPeriods };
