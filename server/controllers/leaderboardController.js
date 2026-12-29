// 23101106-University Leaderboard — MODULE 3 / FEATURE 8. The public ranking of Bangladeshi
// universities, built with three MongoDB aggregation pipelines running in parallel:
//   1. students   -> how many active students each university has (from the users collection)
//   2. earnings   -> sum of released money per university        (from the ledger entries)
//   3. ratings    -> average of the employer ratings per university (from the applications)
// Then the three lists are merged into one row per university and sorted by earnings desc.
const Application = require("../models/Application");
const LedgerEntry = require("../models/LedgerEntry");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");

const getUniversityLeaderboard = asyncHandler(async (_req, res) => {
  // 23101106-University Leaderboard: these three arrays are the three columns of data.
  const [students, earnings, ratings] = await Promise.all([
    User.aggregate([
      { $match: { role: "student", isBanned: { $ne: true } } },
      { $group: { _id: { $ifNull: ["$university", "Not specified"] }, activeStudents: { $sum: 1 } } },
    ]),
    LedgerEntry.aggregate([
      { $match: { currency: "BDT" } },
      { $group: { _id: "$studentId", total: { $sum: "$amount" } } },
      { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "student" } },
      { $unwind: "$student" },
      { $match: { "student.role": "student", "student.isBanned": { $ne: true } } },
      { $group: { _id: { $ifNull: ["$student.university", "Not specified"] }, totalEarnings: { $sum: "$total" } } },
    ]),
    Application.aggregate([
      { $match: { "rating.score": { $gte: 1 } } },
      { $group: { _id: "$studentId", average: { $avg: "$rating.score" } } },
      { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "student" } },
      { $unwind: "$student" },
      { $match: { "student.role": "student", "student.isBanned": { $ne: true } } },
      { $group: { _id: { $ifNull: ["$student.university", "Not specified"] }, averageRating: { $avg: "$average" } } },
    ]),
  ]);
  // 23101106-University Leaderboard: merge the three lists by university name.
  const earningsByUniversity = new Map(earnings.map((row) => [row._id, row.totalEarnings]));
  const ratingsByUniversity = new Map(ratings.map((row) => [row._id, row.averageRating]));
  const leaderboard = students
    .map((row) => ({
      university: row._id,
      activeStudents: row.activeStudents,
      totalEarnings: earningsByUniversity.get(row._id) || 0,
      averageRating: ratingsByUniversity.get(row._id) || 0,
    }))
    // 23101106-University Leaderboard: change this line to change the ranking rule
    // (currently: most earnings first, then highest rating as the tie-breaker).
    .sort((a, b) => b.totalEarnings - a.totalEarnings || b.averageRating - a.averageRating || a.university.localeCompare(b.university))
    .map((row, index) => ({ rank: index + 1, ...row }));
  res.json({ leaderboard });
});

module.exports = { getUniversityLeaderboard };
