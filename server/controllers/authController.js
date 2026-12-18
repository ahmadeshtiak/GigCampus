const User = require("../models/User");
const PhoneOtp = require("../models/PhoneOtp");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");
const axios = require("axios");

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  university: user.university,
  profile: user.profile,
  verification: { status: user.verification?.status || "not_submitted" },
});

const issueToken = (user) => jwt.sign(
  { userId: user._id, role: user.role, tokenVersion: user.tokenVersion || 0 },
  process.env.JWT_SECRET,
  { expiresIn: "7d" }
);

const authResponse = (res, user, status = 200, message = "Login successful.") => {
  res.status(status).json({ message, token: issueToken(user), user: publicUser(user) });
};

// Register a new user
const register = async (req, res) => {
  try {
    const { name, email, password, role, university } = req.body;

    // Validate required fields
    if (typeof name !== "string" || name.trim().length < 2
      || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      || typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        message: "Enter a name, valid email, and password of at least 8 characters.",
      });
    }

    if (!["student", "employer"].includes(role || "student")) {
      return res.status(400).json({ message: "Choose Student or Employer as your account role." });
    }

    // Check whether email already exists
    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: role || "student",
      university,
      authProvider: "password",
    });

    authResponse(res, user, 201, "Account registered successfully.");
  } catch (error) {
    console.error("Registration error:", error);
    if (error.code === 11000) return res.status(409).json({ message: "An account with this email already exists." });
    res.status(500).json({
      message: "Registration failed.",
    });
  }
};

// Login an existing user
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    // Find user and include password
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");

    if (!user || user.isBanned) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    // Compare entered password with hashed password
    const isPasswordCorrect = user.password ? await bcrypt.compare(password, user.password) : false;

    if (!isPasswordCorrect) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    authResponse(res, user);
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      message: "Login failed.",
    });
  }
};

const hashOtp = (code) => crypto.createHmac("sha256", process.env.JWT_SECRET).update(code).digest("hex");

const requestPhoneOtp = async (req, res) => {
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const purpose = req.body?.purpose;
  const role = req.body?.role || "student";
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    return res.status(400).json({ message: "Enter a phone number in international format, such as +8801XXXXXXXXX." });
  }
  if (!["login", "register"].includes(purpose) || !["student", "employer"].includes(role)) {
    return res.status(400).json({ message: "Choose a valid OTP flow and account role." });
  }
  if (purpose === "register" && name.length < 2) {
    return res.status(400).json({ message: "Enter your name to register." });
  }
  if (purpose === "register" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: "Enter a valid email address to register." });
  }
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN || !process.env.TWILIO_FROM_NUMBER) {
    return res.status(503).json({ message: "Phone OTP is not configured. Set up the SMS provider before using this option." });
  }
  try {
    const existingUser = await User.findOne({ $or: [{ phone }, ...(purpose === "register" ? [{ email }] : [])] });
    if ((purpose === "register" && existingUser) || (purpose === "login" && (!existingUser || existingUser.isBanned))) {
      return res.status(purpose === "register" ? 409 : 401).json({
        message: purpose === "register" ? "This email or phone number already has an account." : "No active account uses this phone number.",
      });
    }
    const code = String(crypto.randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await PhoneOtp.findOneAndUpdate(
      { phone },
      { phone, codeHash: hashOtp(code), purpose, name, email, role, attempts: 0, expiresAt },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    const body = new URLSearchParams({ To: phone, From: process.env.TWILIO_FROM_NUMBER, Body: `Your GigCampus verification code is ${code}. It expires in 5 minutes.` });
    await axios.post(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(process.env.TWILIO_ACCOUNT_SID)}/Messages.json`,
      body,
      { auth: { username: process.env.TWILIO_ACCOUNT_SID, password: process.env.TWILIO_AUTH_TOKEN } }
    );
    res.status(202).json({ message: "Verification code sent. It expires in 5 minutes." });
  } catch (error) {
    console.error("Phone OTP delivery error:", error.response?.data?.message || error.message);
    res.status(502).json({ message: "Could not send the verification code. Please try again." });
  }
};

const verifyPhoneOtp = async (req, res) => {
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
  if (!/^\+[1-9]\d{7,14}$/.test(phone) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: "Enter the phone number and 6-digit code." });
  }
  try {
    const otp = await PhoneOtp.findOne({ phone, expiresAt: { $gt: new Date() } });
    if (!otp || otp.attempts >= 5) {
      if (otp) await PhoneOtp.deleteOne({ _id: otp._id });
      return res.status(401).json({ message: "The code is invalid or expired. Request a new one." });
    }
    const actual = Buffer.from(hashOtp(code), "hex");
    const expected = Buffer.from(otp.codeHash, "hex");
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
      otp.attempts += 1;
      if (otp.attempts >= 5) await otp.deleteOne();
      else await otp.save();
      return res.status(401).json({ message: "The verification code is incorrect." });
    }
    let user = await User.findOne({ phone });
    if (otp.purpose === "register") {
      if (user) return res.status(409).json({ message: "This phone number already has an account." });
      user = await User.create({ name: otp.name, email: otp.email, phone, role: otp.role, authProvider: "phone" });
    } else if (!user || user.isBanned) {
      return res.status(401).json({ message: "No active account uses this phone number." });
    }
    await PhoneOtp.deleteOne({ _id: otp._id });
    authResponse(res, user, 200, "Phone verified successfully.");
  } catch (error) {
    console.error("Phone OTP verification error:", error);
    if (error.code === 11000) return res.status(409).json({ message: "This email or phone number already has an account." });
    res.status(500).json({ message: "Could not verify the phone number." });
  }
};

const googleLogin = async (req, res) => {
  const idToken = typeof req.body?.credential === "string" ? req.body.credential : "";
  const role = req.body?.role || "student";
  if (!idToken) return res.status(400).json({ message: "Google credential is required." });
  if (!["student", "employer"].includes(role)) return res.status(400).json({ message: "Choose Student or Employer as your account role." });
  if (!process.env.GOOGLE_CLIENT_ID) return res.status(503).json({ message: "Google sign-in is not configured." });
  try {
    const { data } = await axios.get("https://oauth2.googleapis.com/tokeninfo", {
      params: { id_token: idToken },
      timeout: 8000,
    });
    if (data.aud !== process.env.GOOGLE_CLIENT_ID || data.email_verified !== "true" || !data.email) {
      return res.status(401).json({ message: "Google did not provide a verified account for this application." });
    }
    let user = await User.findOne({ $or: [{ googleId: data.sub }, { email: data.email.toLowerCase() }] });
    if (user?.isBanned) return res.status(401).json({ message: "This account is unavailable." });
    if (!user) {
      user = await User.create({
        name: data.name || data.email,
        email: data.email.toLowerCase(),
        googleId: data.sub,
        authProvider: "google",
        role,
      });
    } else if (!user.googleId) {
      user.googleId = data.sub;
      await user.save();
    }
    authResponse(res, user);
  } catch (error) {
    console.error("Google sign-in error:", error.response?.data?.error_description || error.message);
    const status = error.response?.status === 400 ? 401 : 502;
    res.status(status).json({ message: status === 401
      ? "Google sign-in could not be verified. Please try again."
      : "Google sign-in is temporarily unavailable. Please try again." });
  }
};

module.exports = {
  register,
  login,
  requestPhoneOtp,
  verifyPhoneOtp,
  googleLogin,
};
