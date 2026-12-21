// MODULE 1 / FEATURE 1 (freemium): route guard for Student Pro features.
// Loads the account once per request and attaches the resolved plan so controllers and
// response payloads agree on what the user is paying for.
const User = require("../models/User");
const HttpError = require("../utils/httpError");
const asyncHandler = require("../utils/asyncHandler");
const { planState } = require("../utils/subscription");

const loadSubscription = asyncHandler(async (req, _res, next) => {
  const user = await User.findById(req.user.userId).select("subscription role isBanned");
  if (!user) throw new HttpError(401, "This account could not be found. Please log in again.");
  req.userDoc = user;
  req.subscription = planState(user);
  next();
});

// Used by controllers that already validate the request body before touching the database
// (e.g. CV ownership checks must answer 403 without a query).
const subscriptionFor = async (userId) => {
  const user = await User.findById(userId).select("subscription");
  return { user, subscription: planState(user) };
};

const requirePro = (feature) => asyncHandler(async (req, _res, next) => {
  const user = await User.findById(req.user.userId).select("subscription role isBanned");
  if (!user) throw new HttpError(401, "This account could not be found. Please log in again.");
  req.userDoc = user;
  req.subscription = planState(user);
  if (!req.subscription.active) {
    throw new HttpError(
      402,
      "This is a Student Pro feature. Upgrade to unlock AI summaries, grammar & tone rewrites and premium templates.",
      [{ field: "subscription", message: "student_pro_required", feature }]
    );
  }
  next();
});

module.exports = { loadSubscription, requirePro, subscriptionFor };
