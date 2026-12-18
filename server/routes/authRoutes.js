const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  register,
  login,
  requestPhoneOtp,
  verifyPhoneOtp,
  googleLogin,
} = require("../controllers/authController");

const router = express.Router();
const otpRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many verification attempts. Wait 15 minutes and try again." },
});
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Wait 15 minutes and try again." },
});

// Register a new user
router.post("/register", authRateLimit, register);

// Login an existing user
router.post("/login", authRateLimit, login);
router.post("/otp/request", otpRateLimit, requestPhoneOtp);
router.post("/otp/verify", otpRateLimit, verifyPhoneOtp);
router.post("/google", authRateLimit, googleLogin);

module.exports = router;
