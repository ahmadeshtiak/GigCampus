// MODULE 3 / FEATURE 5: student wallet and withdrawals.
const express = require("express");

const authMiddleware = require("../middleware/authMiddleware");
const { requireStudent } = require("../middleware/requireStudent");
const {
  getWallet,
  getWalletTransactions,
  getWithdrawals,
  createWithdrawal,
} = require("../controllers/walletController");
const { errorHandler } = require("../middleware/errorHandler");

const router = express.Router();

router.use(authMiddleware);
router.use(requireStudent);

router.get("/", getWallet);
router.get("/transactions", getWalletTransactions);
router.get("/withdrawals", getWithdrawals);
router.post("/withdrawals", createWithdrawal);

router.use(errorHandler);

module.exports = router;
