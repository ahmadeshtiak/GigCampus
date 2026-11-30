const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    role: { type: String, enum: ["student", "employer"], default: "student" },
    university: { type: String, default: "BRAC University" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
