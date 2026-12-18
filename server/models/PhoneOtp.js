const mongoose = require("mongoose");

const phoneOtpSchema = new mongoose.Schema({
  phone: { type: String, required: true },
  codeHash: { type: String, required: true },
  purpose: { type: String, enum: ["login", "register"], required: true },
  name: { type: String, default: "" },
  email: { type: String, default: "" },
  role: { type: String, enum: ["student", "employer"], default: "student" },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, expires: 0 },
  createdAt: { type: Date, default: Date.now },
});

phoneOtpSchema.index({ phone: 1 }, { unique: true });

module.exports = mongoose.model("PhoneOtp", phoneOtpSchema);
