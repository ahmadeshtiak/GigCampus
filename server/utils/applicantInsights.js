// MODULE 2 / FEATURE 3: Small pure helpers that turn raw CV and rating data into the
// "major" and "past rating" facts shown on the employer dashboard. No database access here,
// so they can be unit tested on their own.

// Prefer the explicit `major` field. Older CVs only have `degree` ("BSc in Computer Science"),
// so fall back to the text after "in".
function majorFromEducation(education = []) {
  for (const entry of education) {
    const major = entry?.major?.trim();
    if (major) return major;
  }
  for (const entry of education) {
    const match = /\bin\s+(.+)$/i.exec(entry?.degree?.trim() || "");
    if (match) return match[1].trim();
  }
  return "";
}

// ratedRows: [{ _id, studentId, rating: { score } }] covering every rated application.
// "Past" means every rating except the one on the application being looked at.
function pastRatingFor(application, ratedRows) {
  const studentId = String(application.studentId?._id || application.studentId || "");
  const scores = ratedRows
    .filter((row) => String(row.studentId) === studentId && String(row._id) !== String(application._id))
    .map((row) => row.rating?.score)
    .filter((score) => Number.isFinite(score));

  if (scores.length === 0) return { average: null, count: 0 };
  const total = scores.reduce((sum, score) => sum + score, 0);
  return { average: Math.round((total / scores.length) * 10) / 10, count: scores.length };
}

module.exports = { majorFromEducation, pastRatingFor };
