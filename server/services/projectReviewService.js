// MODULE 3 / FEATURE 6: two-way review service.
//
// Rules enforced here (not in the browser):
//   * only the two parties of a hired project may review each other;
//   * a review can only be written after the project concluded (all payments Paid);
//   * each party writes exactly one review per project;
//   * an employer's review of a student is mirrored onto Application.rating so the existing
//     employer dashboard filters and the university leaderboard keep working unchanged.
const Application = require("../models/Application");
const Gig = require("../models/Gig");
const Payment = require("../models/Payment");
const ProjectReview = require("../models/ProjectReview");
const User = require("../models/User");
const HttpError = require("../utils/httpError");
const {
  CATEGORY_KEYS,
  isScore,
  isProjectConcluded,
  summarizeReviews,
  toPublicReviews,
} = require("../utils/trustScore");

const COMMENT_MAX = 1000;
const REVIEW_WINDOW_DAYS = Number(process.env.REVIEW_WINDOW_DAYS) || 120;

const plain = (doc) => (doc && typeof doc.toObject === "function" ? doc.toObject() : doc);
const sameId = (a, b) => Boolean(a && b) && String(a) === String(b);

const directionFor = (role) => (role === "employer" ? "employer_to_student" : "student_to_employer");

const displayNameOf = (user, role) => {
  const doc = plain(user) || {};
  const company = doc.profile?.companyName?.trim();
  return (role === "employer" ? company || doc.name : doc.name) || "GigCampus member";
};

const subtitleOf = (user, role) => {
  const doc = plain(user) || {};
  return role === "employer" ? (doc.profile?.businessAddress?.trim() || "") : (doc.university || "");
};

function sanitizeCategories(categories) {
  const source = categories && typeof categories === "object" ? categories : {};
  const clean = {};
  for (const key of CATEGORY_KEYS) {
    clean[key] = isScore(source[key]) ? source[key] : null;
  }
  return clean;
}

// Loads everything a review decision needs: the application, its gig, the two parties,
// the payment status (is the project finished?) and the reviews already written.
async function loadProject(applicationId) {
  const application = plain(await Application.findById(applicationId));
  if (!application) throw new HttpError(404, "Application not found.");

  const gig = plain(await Gig.findById(application.gigId));
  if (!gig) throw new HttpError(404, "The gig for this application no longer exists.");

  const payments = (await Payment.find({ applicationId: application._id })) || [];
  const conclusion = isProjectConcluded(payments.map(plain));
  const reviews = ((await ProjectReview.find({ applicationId: application._id })) || []).map(plain);

  return {
    application,
    gig,
    payments: payments.map(plain),
    conclusion,
    reviews,
    studentId: application.studentId,
    employerId: gig.employerId,
  };
}

function viewerRole(project, userId) {
  if (sameId(project.studentId, userId)) return "student";
  if (sameId(project.employerId, userId)) return "employer";
  return null;
}

async function eligibilityFor(user, applicationId) {
  const project = await loadProject(applicationId);
  const role = viewerRole(project, user.userId);
  if (!role) throw new HttpError(403, "You can only review the other party of your own projects.");

  const mine = project.reviews.find((review) => sameId(review.authorId, user.userId));
  const theirs = project.reviews.find((review) => !sameId(review.authorId, user.userId));
  const subjectId = role === "student" ? project.employerId : project.studentId;

  return {
    applicationId: String(project.application._id),
    project: {
      title: project.gig.title || "",
      companyName: project.gig.companyName || "",
      completedAt: project.conclusion.completedAt,
    },
    role,
    counterpart: { id: String(subjectId), name: displayNameOf(await User.findById(subjectId), role === "student" ? "employer" : "student") },
    canReview: project.conclusion.concluded && !mine,
    concluded: project.conclusion.concluded,
    reason: project.conclusion.concluded ? "" : project.conclusion.reason,
    alreadyReviewed: Boolean(mine),
    myReview: mine ? { score: mine.score, comment: mine.comment, createdAt: mine.createdAt } : null,
    theirReview: theirs ? { score: theirs.score, comment: theirs.comment, createdAt: theirs.createdAt } : null,
    reviewWindowDays: REVIEW_WINDOW_DAYS,
  };
}

async function createProjectReview(user, { applicationId, score, comment = "", categories, wouldWorkAgain = null }) {
  if (!applicationId) throw new HttpError(422, "Choose the project you are reviewing.", [{ field: "applicationId", message: "applicationId is required." }]);
  if (!isScore(score)) {
    throw new HttpError(422, "Choose a whole-star rating from 1 to 5.", [{ field: "score", message: "Rating must be a whole number from 1 to 5." }]);
  }
  const text = typeof comment === "string" ? comment.trim() : "";
  if (text.length > COMMENT_MAX) {
    throw new HttpError(422, `Keep the review under ${COMMENT_MAX} characters.`, [{ field: "comment", message: "Too long." }]);
  }

  const project = await loadProject(applicationId);
  const role = viewerRole(project, user.userId);
  if (!role) throw new HttpError(403, "You can only review the other party of your own projects.");

  if (project.application.status !== "Hired") {
    throw new HttpError(409, "A review opens once the project has been delivered.");
  }
  if (!project.conclusion.concluded) {
    throw new HttpError(409, project.conclusion.reason);
  }

  const direction = directionFor(role);
  if (project.reviews.some((review) => review.direction === direction)) {
    throw new HttpError(409, "You have already reviewed this project.");
  }

  const subjectId = role === "employer" ? project.studentId : project.employerId;
  const subjectRole = role === "employer" ? "student" : "employer";
  const [author, subject] = await Promise.all([
    User.findById(user.userId),
    User.findById(subjectId),
  ]);

  const review = await ProjectReview.create({
    applicationId: project.application._id,
    gigId: project.gig._id,
    direction,
    authorId: user.userId,
    authorRole: role,
    subjectId,
    subjectRole,
    score,
    comment: text,
    categories: sanitizeCategories(categories),
    wouldWorkAgain: typeof wouldWorkAgain === "boolean" ? wouldWorkAgain : null,
    status: "published",
    authorSnapshot: {
      displayName: displayNameOf(author, role),
      subtitle: subtitleOf(author, role),
    },
    projectSnapshot: {
      title: project.gig.title || "",
      companyName: project.gig.companyName || "",
      completedAt: project.conclusion.completedAt,
    },
  });

  // Backwards compatibility with Module 2 / Feature 3: the employer's rating of the student is
  // still stored on the application, so the applicant "past rating" filter and the university
  // leaderboard keep working with the new two-way reviews.
  if (role === "employer") {
    project.application.rating = { score, comment: text.slice(0, 500), ratedAt: new Date() };
    await Application.updateOne(
      { _id: project.application._id },
      { $set: { rating: project.application.rating } }
    );
  }

  return {
    review: plain(review),
    direction,
    subjectRole,
    subjectName: displayNameOf(subject, subjectRole),
  };
}

// Trust Profile of one account: score, distribution and the newest published reviews.
async function trustProfileFor(userId, { limit = 10 } = {}) {
  const reviews = ((await ProjectReview.find({ subjectId: userId, status: "published" })) || []).map(plain);
  return {
    ...summarizeReviews(reviews),
    reviews: toPublicReviews(reviews, limit),
  };
}

function isConcludedAndOpenFor(application, role, concluded) {
  if (!concluded) return false;
  return application.status === "Hired" && (role === "student" || role === "employer");
}

// Projects that finished and the caller has not reviewed yet (drives the "Rate your project" list).
async function pendingReviewsFor(user) {
  const role = user.role === "employer" ? "employer" : "student";
  let applications = [];

  if (role === "employer") {
    const gigs = (await Gig.find({ employerId: user.userId })) || [];
    const gigIds = gigs.map((gig) => plain(gig)._id);
    if (!gigIds.length) return [];
    applications = (await Application.find({ gigId: { $in: gigIds }, status: "Hired" })) || [];
  } else {
    applications = (await Application.find({ studentId: user.userId, status: "Hired" })) || [];
  }

  const rows = applications.map(plain).filter(Boolean);
  if (!rows.length) return [];

  const ids = rows.map((row) => row._id);
  const [payments, mine] = await Promise.all([
    (await Payment.find({ applicationId: { $in: ids } })) || [],
    (await ProjectReview.find({ applicationId: { $in: ids }, authorId: user.userId })) || [],
  ]);

  const reviewedIds = new Set(mine.map((review) => String(plain(review).applicationId)));
  const paymentsByApplication = new Map();
  for (const payment of payments.map(plain)) {
    const key = String(payment.applicationId);
    paymentsByApplication.set(key, [...(paymentsByApplication.get(key) || []), payment]);
  }

  const pending = [];
  for (const application of rows) {
    const key = String(application._id);
    if (reviewedIds.has(key)) continue;
    const conclusion = isProjectConcluded(paymentsByApplication.get(key) || []);
    if (!isConcludedAndOpenFor(application, role, conclusion.concluded)) continue;

    const gig = plain(await Gig.findById(application.gigId));
    const counterpartId = role === "employer" ? application.studentId : gig?.employerId;
    const counterpart = counterpartId ? await User.findById(counterpartId) : null;

    pending.push({
      applicationId: key,
      project: {
        title: gig?.title || "",
        companyName: gig?.companyName || "",
        completedAt: conclusion.completedAt,
      },
      counterpart: {
        id: counterpartId ? String(counterpartId) : "",
        name: displayNameOf(counterpart, role === "employer" ? "student" : "employer"),
      },
      direction: directionFor(role),
    });
  }

  return pending;
}

// Everything the /reviews dashboard needs for one account.
async function reviewDashboardFor(user) {
  const [trust, received, given, pending] = await Promise.all([
    trustProfileFor(user.userId),
    (await ProjectReview.find({ subjectId: user.userId })) || [],
    (await ProjectReview.find({ authorId: user.userId })) || [],
    pendingReviewsFor(user),
  ]);

  const receivedRows = received.map(plain);
  const givenRows = given.map(plain);

  return {
    role: user.role,
    trust,
    publicProfilePath: user.role === "employer" ? `/campus/companies/${user.userId}` : `/campus/students/${user.userId}`,
    pending,
    received: receivedRows
      .filter((review) => review.status !== "hidden")
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((review) => ({
        id: String(review._id),
        score: review.score,
        comment: review.comment,
        wouldWorkAgain: review.wouldWorkAgain ?? null,
        createdAt: review.createdAt,
        direction: review.direction,
        project: review.projectSnapshot || {},
        author: review.authorSnapshot || {},
      })),
    given: givenRows
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((review) => ({
        id: String(review._id),
        score: review.score,
        comment: review.comment,
        createdAt: review.createdAt,
        direction: review.direction,
        project: review.projectSnapshot || {},
      })),
    awaitingThem: receivedRows.filter((review) => review.status !== "hidden").length,
  };
}

module.exports = {
  COMMENT_MAX,
  REVIEW_WINDOW_DAYS,
  directionFor,
  displayNameOf,
  subtitleOf,
  loadProject,
  eligibilityFor,
  createProjectReview,
  trustProfileFor,
  pendingReviewsFor,
  reviewDashboardFor,
  viewerRole,
};
