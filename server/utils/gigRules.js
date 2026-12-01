const HttpError = require("./httpError");

// Negotiable / Unpaid gigs never carry a real stipend. The shared Gig schema (Feature 4) requires a
// numeric stipend, so they store 0 and compensationType says why.
function normalizeCompensation(gig) {
  if (gig.compensationType && gig.compensationType !== "Fixed") {
    gig.stipend = 0;
    gig.paymentPeriod = undefined;
  }
}

// A gig must be complete before it becomes visible to students (status "open").
function assertPublishable(gig, { checkDeadline = true } = {}) {
  const errors = [];
  const add = (field, message) => errors.push({ field, message });

  if (!gig.companyName?.trim()) add("companyName", "Company name is required to publish.");
  if (!gig.skills || gig.skills.length === 0) add("skills", "Add at least one required skill to publish.");
  if (gig.workMode && gig.workMode !== "Remote" && !gig.location?.trim()) {
    add("location", "Location is required for on-site and hybrid gigs.");
  }
  if ((gig.compensationType || "Fixed") === "Fixed") {
    if (gig.stipend === undefined || gig.stipend === null) add("stipend", "Stipend is required for fixed compensation.");
    if (!gig.paymentPeriod) add("paymentPeriod", "Payment period is required for fixed compensation.");
  }
  if (!gig.applicationDeadline) add("applicationDeadline", "Application deadline is required to publish.");
  else if (checkDeadline && new Date(gig.applicationDeadline).getTime() <= Date.now()) {
    add("applicationDeadline", "Application deadline must be in the future.");
  }

  if (errors.length) throw new HttpError(422, "Some fields need attention.", errors);
}

module.exports = { normalizeCompensation, assertPublishable };
