const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { requireAdmin } = require("../middleware/requireAdmin");
const {
  getAdminOverview,
  getUsers,
  setUserBan,
  getPendingVerifications,
  getVerificationDocument,
  reviewVerification,
  listDisputes,
  createDispute,
  resolveDispute,
  listWithdrawals,
  processWithdrawal,
} = require("../controllers/adminController");
const { errorHandler } = require("../middleware/errorHandler");

const router = express.Router();
router.use(authMiddleware);
router.post("/disputes", createDispute);
router.use(requireAdmin);
router.get("/overview", getAdminOverview);
router.get("/users", getUsers);
router.patch("/users/:id/ban", setUserBan);
router.get("/verifications", getPendingVerifications);
router.get("/verifications/:id/document", getVerificationDocument);
router.patch("/verifications/:id", reviewVerification);
router.get("/disputes", listDisputes);
router.patch("/disputes/:id/resolve", resolveDispute);
// MODULE 3 / FEATURE 5: pay out or reject student wallet withdrawal requests.
router.get("/withdrawals", listWithdrawals);
router.patch("/withdrawals/:id", processWithdrawal);
router.use(errorHandler);
module.exports = router;
