const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

const publicProfileFields = "name email phone role university profile verification.status trustScore totalReviews";

const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.userId).select(publicProfileFields).lean();
  if (!user) throw new HttpError(404, "Profile not found.");
  res.json({ user });
});

const updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = ["name", "university"];
  const updates = {};
  for (const field of allowedFields) {
    if (typeof req.body?.[field] === "string") updates[field] = req.body[field].trim();
  }
  if (req.body?.profile && typeof req.body.profile === "object") {
    const profileFields = ["headline", "bio", "location", "website", "linkedin", "avatarUrl", "companyName", "businessAddress", "taxId"];
    for (const field of profileFields) {
      if (typeof req.body.profile[field] === "string") {
        updates[`profile.${field}`] = req.body.profile[field].trim();
      }
    }
    const avatarUrl = updates["profile.avatarUrl"];
    if (avatarUrl && !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatarUrl)) {
      throw new HttpError(400, "Profile photo must be a JPEG, PNG, or WebP image.");
    }
    if ((avatarUrl?.length || 0) > 900000) {
      throw new HttpError(413, "Profile photo must be smaller than 650 KB.");
    }
    if (req.user.role === "student" && req.body.profile.payoutDetails && typeof req.body.profile.payoutDetails === "object") {
      const payout = req.body.profile.payoutDetails;
      const method = typeof payout.method === "string" ? payout.method : "";
      const provider = typeof payout.provider === "string" ? payout.provider.trim() : "";
      const accountHolder = typeof payout.accountHolder === "string" ? payout.accountHolder.trim() : "";
      const accountNumber = typeof payout.accountNumber === "string" ? payout.accountNumber.trim() : "";
      const routingNumber = typeof payout.routingNumber === "string" ? payout.routingNumber.trim() : "";
      const hasAnyDetails = [method, provider, accountHolder, accountNumber, routingNumber].some(Boolean);
      if (hasAnyDetails && (!["bank", "mobile_wallet"].includes(method) || !provider || !accountHolder || !accountNumber)) {
        throw new HttpError(400, "Provide a payment method, provider, account holder, and account number.");
      }
      if (
        provider.length > 100 ||
        accountHolder.length > 120 ||
        accountNumber.length > 120 ||
        routingNumber.length > 80
      ) {
        throw new HttpError(400, "Payment details exceed the allowed field lengths.");
      }
      updates["profile.payoutDetails"] = {
        method,
        provider,
        accountHolder,
        accountNumber,
        routingNumber,
      };
    }
  }
  const user = await User.findByIdAndUpdate(req.user.userId, { $set: updates }, {
    new: true,
    runValidators: true,
  }).select(publicProfileFields).lean();
  if (!user) throw new HttpError(404, "Profile not found.");
  res.json({ user });
});

const submitVerification = asyncHandler(async (req, res) => {
  if (!req.file) throw new HttpError(400, "Select a verification document to upload.");
  const documentType = req.body?.documentType;
  const expectedType = req.user.role === "student" ? "university_id" : "trade_license";
  if (documentType !== expectedType) {
    throw new HttpError(400, `This account must submit a ${expectedType === "university_id" ? "university ID" : "trade license"}.`);
  }
  const user = await User.findById(req.user.userId);
  if (!user) throw new HttpError(404, "Profile not found.");
  if (user.verification?.status === "verified") {
    throw new HttpError(409, "Your identity is already verified.");
  }
  user.verification = {
    status: "pending",
    documentType,
    documentPath: req.file.path,
    submittedAt: new Date(),
    reviewNote: "",
  };
  await user.save();
  res.status(202).json({ verification: { status: user.verification.status, documentType } });
});

module.exports = { getProfile, updateProfile, submitVerification };
