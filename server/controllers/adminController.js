const mongoose = require("mongoose");
const Dispute = require("../models/Dispute");
const LedgerEntry = require("../models/LedgerEntry");
const User = require("../models/User");
const Withdrawal = require("../models/Withdrawal");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
// MODULE 3 / FEATURE 5: wallet payouts are released by an operator.
const { completeWithdrawal, rejectWithdrawal } = require("../services/walletService");

const getAdminOverview = asyncHandler(async (_req, res) => {
  const [users, transactions, disputes] = await Promise.all([
    User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
    LedgerEntry.aggregate([{ $group: { _id: "$currency", count: { $sum: 1 }, amount: { $sum: "$amount" } } }]),
    Dispute.countDocuments({ status: "open" }),
  ]);
  res.json({ users, transactions, openDisputes: disputes });
});

const getUsers = asyncHandler(async (_req, res) => {
  const users = await User.find({ role: { $ne: "admin" } })
    .select("name email phone role university isBanned verification.status createdAt")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  res.json({ users });
});

const setUserBan = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid user id.");
  if (id === req.user.userId) throw new HttpError(400, "You cannot ban your own admin account.");
  if (typeof req.body?.banned !== "boolean") throw new HttpError(400, "Specify whether the account should be banned.");
  const user = await User.findOneAndUpdate(
    { _id: id, role: { $ne: "admin" } },
    { $set: { isBanned: req.body.banned }, $inc: { tokenVersion: 1 } },
    { new: true }
  ).select("name isBanned");
  if (!user) throw new HttpError(404, "User not found.");
  res.json({ user });
});

const getPendingVerifications = asyncHandler(async (_req, res) => {
  const users = await User.find({ "verification.status": "pending" })
    .select("name email role university verification.documentType verification.submittedAt")
    .sort({ "verification.submittedAt": 1 })
    .lean();
  res.json({ users });
});

const getVerificationDocument = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid user id.");
  const user = await User.findOne({ _id: req.params.id, "verification.status": "pending" })
    .select("+verification.documentPath verification.documentType");
  if (!user?.verification?.documentPath) throw new HttpError(404, "Pending document not found.");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Disposition", "inline");
  res.sendFile(user.verification.documentPath, (error) => {
    if (error && !res.headersSent) res.status(404).json({ message: "Verification document not found." });
  });
});

const reviewVerification = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid user id.");
  const status = req.body?.status;
  if (!["verified", "rejected"].includes(status)) throw new HttpError(400, "Choose verified or rejected.");
  const reviewNote = typeof req.body?.reviewNote === "string" ? req.body.reviewNote.trim().slice(0, 500) : "";
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, "verification.status": "pending" },
    { $set: { "verification.status": status, "verification.reviewedAt": new Date(), "verification.reviewedBy": req.user.userId, "verification.reviewNote": reviewNote } },
    { new: true }
  ).select("name verification.status verification.reviewNote");
  if (!user) throw new HttpError(404, "Pending verification not found.");
  res.json({ user });
});

const listDisputes = asyncHandler(async (_req, res) => {
  const disputes = await Dispute.find()
    .populate("reportedBy", "name email role")
    .populate("ledgerEntryId", "receiptNumber amount currency releasedAt")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  res.json({ disputes });
});

const createDispute = asyncHandler(async (req, res) => {
  const subject = typeof req.body?.subject === "string" ? req.body.subject.trim() : "";
  const details = typeof req.body?.details === "string" ? req.body.details.trim() : "";
  if (subject.length < 3 || details.length < 10) throw new HttpError(400, "Add a subject and at least 10 characters of detail.");
  let ledgerEntryId;
  if (req.body?.ledgerEntryId) {
    if (!mongoose.isValidObjectId(req.body.ledgerEntryId)) throw new HttpError(400, "Invalid transaction id.");
    const entry = await LedgerEntry.findOne({
      _id: req.body.ledgerEntryId,
      $or: [{ studentId: req.user.userId }, { employerId: req.user.userId }],
    }).select("_id");
    if (!entry) throw new HttpError(404, "Transaction not found.");
    ledgerEntryId = entry._id;
  }
  const dispute = await Dispute.create({ reportedBy: req.user.userId, subject, details, ledgerEntryId });
  res.status(201).json({ dispute });
});

const resolveDispute = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid dispute id.");
  const adminNote = typeof req.body?.adminNote === "string" ? req.body.adminNote.trim().slice(0, 2000) : "";
  if (!adminNote) throw new HttpError(400, "A resolution note is required.");
  const dispute = await Dispute.findOneAndUpdate(
    { _id: req.params.id, status: "open" },
    { $set: { status: "resolved", adminNote, resolvedBy: req.user.userId, resolvedAt: new Date() } },
    { new: true }
  );
  if (!dispute) throw new HttpError(404, "Open dispute not found.");
  res.json({ dispute });
});

// ============================================================
// MODULE 3 / FEATURE 5: student wallet payouts.
// The student requests a withdrawal in the app; an operator pays the bank / mobile
// wallet transfer and records it here.
// ============================================================
const listWithdrawals = asyncHandler(async (req, res) => {
  const status = req.query.status;
  const filters = status ? { status } : {};

  const withdrawals = await Withdrawal.find(filters)
    .populate("userId", "name email university")
    .sort({ status: 1, createdAt: 1 })
    .limit(200)
    .lean();

  res.json({ withdrawals });
});

const processWithdrawal = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid withdrawal id.");

  const action = req.body?.action;
  if (!["pay", "reject"].includes(action)) {
    throw new HttpError(400, "Choose either pay or reject for this withdrawal.");
  }

  const result = action === "pay"
    ? await completeWithdrawal(req.params.id, {
      payoutReference: req.body?.payoutReference,
      processedBy: req.user.userId,
    })
    : await rejectWithdrawal(req.params.id, {
      reason: req.body?.reason,
      processedBy: req.user.userId,
    });

  res.json({
    withdrawal: result.withdrawal,
    wallet: {
      availableBalance: result.wallet?.availableBalance,
      pendingBalance: result.wallet?.pendingBalance,
    },
  });
});

module.exports = {
  getAdminOverview,
  listWithdrawals,
  processWithdrawal,
  getUsers,
  setUserBan,
  getPendingVerifications,
  getVerificationDocument,
  reviewVerification,
  listDisputes,
  createDispute,
  resolveDispute,
};
