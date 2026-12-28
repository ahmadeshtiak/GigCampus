// Module 1 / Feature 3: employer gig posting + AI Job Description Enhancer.
// (Gig search and saved-search alerts are Feature 4: see gigController.js and savedSearchController.js.)
const mongoose = require("mongoose");
const Gig = require("../models/Gig");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const { STATUS_TRANSITIONS, GIG_STATUSES } = require("../constants/gigEnums");
const { createGigSchema, updateGigSchema, statusSchema, enhanceSchema } = require("../utils/gigValidation");
const { normalizeCompensation, assertPublishable } = require("../utils/gigRules");
const { enhanceDescription: runEnhancer } = require("../services/aiEnhancer");
const { triggerPostPublication } = require("../services/postPublication");
// Freemium / M1.3: free employers may publish 2 gigs per month; the AI JD Enhancer is SME Pro.
const User = require("../models/User");
const { planState } = require("../utils/subscription");
const { gigQuotaState, quotaError } = require("../utils/gigQuota");

// The JWT payload (see authController) is { userId, role }.
const employerIdOf = (req) => req.user.userId;

const findOwnGig = async (req) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid gig id.");
  const gig = await Gig.findOne({ _id: req.params.id, employerId: employerIdOf(req) });
  // 404 (not 403) so the ids of other employers' gigs are not revealed.
  if (!gig) throw new HttpError(404, "Gig not found.");
  return gig;
};

// POST /api/gigs/enhance-description  — SME Pro only.
// Returns improved description text ONLY. Nothing is saved and no alerts are triggered.
const enhanceDescription = asyncHandler(async (req, res) => {
  const input = enhanceSchema.parse(req.body);
  const enhancement = await runEnhancer(input);
  res.json({ enhancement });
});

// POST /api/gigs        body.status: "open" (default, publishes) | "draft"
const createGig = asyncHandler(async (req, res) => {
  const input = createGigSchema.parse(req.body);

  // employerId / publishedAt / timestamps are never taken from the request body.
  const gig = new Gig({ ...input, employerId: employerIdOf(req) });
  normalizeCompensation(gig);

  if (gig.status === "open") {
    assertPublishable(gig);

    // Freemium / M1.3: free accounts may publish 2 gigs per calendar month.
    const user = await User.findById(employerIdOf(req)).select("role subscription");
    const subscription = planState(user);
    const quota = await gigQuotaState({ userId: employerIdOf(req) }, subscription);

    if (!quota.canPost) {
      const error = quotaError(quota);
      throw new HttpError(error.status, error.message, error.fields);
    }

    gig.publishedAt = new Date();
  }
  await gig.save();

  // Alerts go out only for published gigs, never for drafts.
  if (gig.status === "open") triggerPostPublication(gig);

  res.status(201).json({
    message: gig.status === "open" ? "Gig published successfully." : "Draft saved.",
    gig,
  });
});

// GET /api/gigs/employer?status=&page=&limit=
const getEmployerGigs = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const filter = { employerId: employerIdOf(req) };

  if (req.query.status) {
    if (!GIG_STATUSES.includes(req.query.status)) throw new HttpError(400, "Unknown status filter.");
    filter.status = req.query.status;
  }

  const [gigs, total] = await Promise.all([
    Gig.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Gig.countDocuments(filter),
  ]);

  res.json({ count: gigs.length, gigs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

// PATCH /api/gigs/:id   Edit fields. Never changes status and never sends alerts.
const updateGig = asyncHandler(async (req, res) => {
  const update = updateGigSchema.parse(req.body);
  const gig = await findOwnGig(req);

  gig.set(update);
  normalizeCompensation(gig);

  // A live gig must stay complete; only re-check the deadline if the employer changed it.
  if (gig.status === "open") assertPublishable(gig, { checkDeadline: gig.isModified("applicationDeadline") });

  await gig.save();
  res.json({ message: "Gig updated.", gig });
});

// PATCH /api/gigs/:id/status   Publish a draft, pause, close, reopen, mark filled.
const updateGigStatus = asyncHandler(async (req, res) => {
  const { status: next } = statusSchema.parse(req.body);
  const gig = await findOwnGig(req);

  if (gig.status === next) return res.json({ message: "No change.", gig });
  if (!(STATUS_TRANSITIONS[gig.status] || []).includes(next)) {
    throw new HttpError(409, `A ${gig.status} gig cannot be changed to ${next}.`);
  }

  // First publication: draft -> open.
  if (gig.status === "draft" && next === "open") {
    assertPublishable(gig);

    // Freemium / M1.3: publishing a draft counts against the monthly allowance.
    const user = await User.findById(employerIdOf(req)).select("role subscription");
    const quota = await gigQuotaState({ userId: employerIdOf(req) }, planState(user));

    if (!quota.canPost) {
      const error = quotaError(quota);
      throw new HttpError(error.status, error.message, error.fields);
    }

    // Atomic guard: if two requests race, only one flips draft -> open and triggers alerts.
    const published = await Gig.findOneAndUpdate(
      { _id: gig._id, employerId: employerIdOf(req), status: "draft" },
      { $set: { status: "open", publishedAt: new Date() } },
      { new: true }
    );
    if (!published) throw new HttpError(409, "This gig was already published.");

    triggerPostPublication(published);
    return res.json({ message: "Gig published successfully.", gig: published });
  }

  // Reopening must not bring back a gig whose deadline has already passed.
  if (next === "open" && gig.applicationDeadline && gig.applicationDeadline.getTime() <= Date.now()) {
    throw new HttpError(422, "Some fields need attention.", [
      { field: "applicationDeadline", message: "The application deadline has passed. Edit the deadline before reopening." },
    ]);
  }

  // Pause / close / fill / reopen. Never re-sends "new gig" alerts.
  gig.status = next;
  await gig.save();
  res.json({ message: `Gig is now ${next}.`, gig });
});

// GET /api/gigs/employer/usage - what the current plan still allows (M1.3).
const getPostingUsage = asyncHandler(async (req, res) => {
  const user = await User.findById(employerIdOf(req)).select("role subscription");
  const subscription = planState(user);
  const quota = await gigQuotaState({ userId: employerIdOf(req) }, subscription);

  res.json({
    quota,
    tier: {
      name: subscription.tierName,
      active: subscription.active,
      role: subscription.role,
    },
    features: {
      aiJdEnhancer: subscription.active,
      unlimitedPosts: subscription.active,
    },
  });
});

module.exports = {
  enhanceDescription,
  createGig,
  getEmployerGigs,
  getPostingUsage,
  updateGig,
  updateGigStatus,
};
