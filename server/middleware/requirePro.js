// Freemium: route guard for paid features on either side of the marketplace.
// Loads the account once per request and attaches the resolved plan so controllers and
// response payloads agree on what the user is paying for (Student Pro or SME Pro).
const User = require("../models/User");
const HttpError = require("../utils/httpError");
const asyncHandler = require("../utils/asyncHandler");
const { planState } = require("../utils/subscription");
const { featureLabel, tierName } = require("../constants/billing");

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
  const user = await User.findById(userId).select("subscription role");
  return { user, subscription: planState(user) };
};

// Legacy name kept for existing routes: gates any paid feature for the account's own tier.
const requirePro = (feature) => asyncHandler(async (req, _res, next) => {
  const user = await User.findById(req.user.userId).select("subscription role isBanned");
  if (!user) throw new HttpError(401, "This account could not be found. Please log in again.");

  req.userDoc = user;
  req.subscription = planState(user);

  if (!req.subscription.active) {
    const tier = tierName(req.subscription.role);
    throw new HttpError(
      402,
      `${featureLabel(feature)} is a ${tier} feature. Upgrade to unlock it.`,
      [{ field: "subscription", message: req.subscription.role === "employer" ? "sme_pro_required" : "student_pro_required", feature }]
    );
  }

  next();
});

// Gates a paid feature that only makes sense for one role (e.g. AI JD Enhancer is SME Pro).
const requireTierFeature = (feature, role) => asyncHandler(async (req, _res, next) => {
  const user = await User.findById(req.user.userId).select("subscription role isBanned");
  if (!user) throw new HttpError(401, "This account could not be found. Please log in again.");

  if (user.role !== role) {
    throw new HttpError(403, `Only ${role} accounts can use this feature.`);
  }

  const subscription = planState(user);
  if (!subscription.active) {
    throw new HttpError(
      402,
      `${featureLabel(feature)} is a ${tierName(role)} feature. Upgrade to unlock it.`,
      [{ field: "subscription", message: role === "employer" ? "sme_pro_required" : "student_pro_required", feature }]
    );
  }

  req.userDoc = user;
  req.subscription = subscription;
  next();
});

module.exports = { loadSubscription, requirePro, requireTierFeature, subscriptionFor };
