// MODULE 3 / FEATURE 3
// Contract Creation, Editing and Review Controller [23101024]
//Limit Project Title to 100 characters src-features-contracts-jsx + backend - server-controllers-contractcontrollers.js + server-models-contacts
const { z } = require("zod");

const Contract = require("../models/Contract");
const Application = require("../models/Application");
const Gig = require("../models/Gig");

const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

const {
  validateId,
  participantFilter,
  findAuthorizedContract,
  verifyHiredApplication,
  verifyRevision,
  verifyEditable,
  saveContract,
} = require("../utils/contractAccess");

// ============================================================
// CONTRACT INPUT VALIDATION [23101024]
// ============================================================

// Payment amounts must be non-negative integers in poisha.
const amountSchema = z.number()
  .int()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER);

// Accepts valid dates in YYYY-MM-DD format.
const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(value);

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Invalid date.");

// Defines the fields that an employer is allowed to edit.
const contractFields = z.object({
  projectTitle: z.string().trim().min(1).max(200), //Limit Project Title to 100 characters 2
  //projectLocation: z.string().trim().max(200).default(""), // //Add Project Location field 5
  projectDetails: z.string().trim().min(1).max(20000), 

  totalAmountMinor: amountSchema,

  currency: z.literal("BDT").default("BDT"),

  deadline: dateSchema,

  terms: z.string().trim().max(20000).default(""),

  paymentSchedule: z.array(
    z.object({
      title: z.string().trim().min(1).max(200),
      dueDate: dateSchema,
      //note: z.string().trim().max(200).default(""), ////add a new field in payment 6
      amountMinor: amountSchema,
    }).strict()
  ).max(50).default([]),
}).strict();

// Ensures scheduled payments match the total contract amount.
// The existing Milestone model is not modified.
function validatePaymentSchedule(data) {
  const schedule = data.paymentSchedule || [];

  if (!schedule.length) {
    return;
  }

  let total = 0;

  for (const payment of schedule) {
    total += payment.amountMinor;

    if (!Number.isSafeInteger(total)) {
      throw new HttpError(400, "Payment amount is too large.");
    }

    if (
      new Date(payment.dueDate) >
      new Date(data.deadline)
    ) {
      throw new HttpError(
        400,
        "A payment deadline cannot exceed the project deadline."
      );
    }
  }

  if (total !== data.totalAmountMinor) {
    throw new HttpError(
      400,
      "Scheduled payments must equal the total contract amount."
    );
  }
}

// Removes previous approvals whenever a contract is revised.
// New signatures are required for the updated agreement.
function invalidateConfirmations(contract) {
  contract.employerSignature = null;
  contract.studentSignature = null;
}

// Prevents progression while change requests remain unresolved.
function verifyReviewReady(contract) {
  if (contract.suggestions.some((item) => !item.resolvedAt)) {
    throw new HttpError(
      409,
      "Resolve all pending suggestions before continuing."
    );
  }

  if (!contract.terms.trim()) {
    throw new HttpError(
      400,
      "Contract terms are required."
    );
  }

  if (
    contract.totalAmountMinor > 0 &&
    contract.paymentSchedule.length === 0
  ) {
    throw new HttpError(
      400,
      "A paid contract requires a payment schedule."
    );
  }

  validatePaymentSchedule(contract);
}

// ============================================================
// CREATE CONTRACT [23101024]
// ============================================================

// Only an employer can create a contract for a hired student.
const createContract = asyncHandler(async (req, res) => {
  const { applicationId, ...fields } = req.body || {};

  validateId(applicationId);

  const data = contractFields.parse(fields);
  validatePaymentSchedule(data);

  // Retrieve the application using its existing MongoDB ID.
  const application = await Application.findById(applicationId);

  if (!application) {
    throw new HttpError(404, "Application not found.");
  }

  // Verify that the logged-in employer owns the gig.
  const gig = await Gig.findOne({
    _id: application.gigId,
    employerId: req.user.userId,
  });

  if (!gig) {
    throw new HttpError(404, "Application not found.");
  }

  // Only hired applicants are eligible for digital contracts.
  if (application.status !== "Hired") {
    throw new HttpError(
      409,
      "Contracts can only be created for hired students."
    );
  }

  try {
    const contract = await Contract.create({
      ...data,
      applicationId: application._id,
      gigId: gig._id,
      employerId: req.user.userId,
      studentId: application.studentId,
      status: "Draft",
    });

    res.status(201).json({ contract });

  } catch (error) {
    // Prevent duplicate contracts for the same application.
    if (error.code === 11000) {
      throw new HttpError(
        409,
        "A contract already exists for this application."
      );
    }

    throw error;
  }
});

// ============================================================
// RETRIEVE CONTRACTS [23101024]
// ============================================================

// Returns contracts belonging to the logged-in user.
const getContracts = asyncHandler(async (req, res) => {
  const filter = participantFilter(req.user);

  // Unshared drafts remain private to employers.
  if (req.user.role === "student") {
    filter.status = { $ne: "Draft" };
  }

  const contracts = await Contract.find(filter)
    .populate("studentId", "name")
    .populate("employerId", "name")
    .populate("gigId", "title companyName")
    .sort({ updatedAt: -1 })
    .lean();

  res.json({ contracts });
});

// Returns a single authorized contract for detailed review.
const getContractById = asyncHandler(async (req, res) => {
  const contract = await findAuthorizedContract(
    req.params.id,
    req.user
  );

  await contract.populate([
    { path: "studentId", select: "name" },
    { path: "employerId", select: "name" },
    { path: "gigId", select: "title companyName" },
  ]);

  res.json({ contract });
});

// ============================================================
// UPDATE CONTRACT [23101024]
// ============================================================

// Allows the employer to customize or revise the contract.
const updateContract = asyncHandler(async (req, res) => {
  const contract = await findAuthorizedContract(
    req.params.id,
    req.user
  );

  verifyEditable(contract);
  await verifyHiredApplication(contract);

  const { revision, ...fields } = req.body || {};

  verifyRevision(contract, revision);

  const data = contractFields.parse(fields);
  validatePaymentSchedule(data);

  // Update only validated contract content.
  contract.set(data);

  // A new revision invalidates previous signatures.
  contract.revision += 1;
  contract.status = "Draft";

  invalidateConfirmations(contract);

  await saveContract(contract);

  res.json({ contract });
});

// ============================================================
// SEND CONTRACT FOR REVIEW [23101024]
// ============================================================

const sendForReview = asyncHandler(async (req, res) => {
  const contract = await findAuthorizedContract(
    req.params.id,
    req.user
  );

  verifyEditable(contract);
  verifyRevision(contract, req.body?.revision);

  await verifyHiredApplication(contract);

  if (
    !["Draft", "Changes Requested"].includes(contract.status)
  ) {
    throw new HttpError(
      409,
      "This contract is not ready to be sent for review."
    );
  }

  verifyReviewReady(contract);

  contract.status = "Under Review";

  await saveContract(contract);

  res.json({ contract });
});

// ============================================================
// CONTRACT CHANGE SUGGESTIONS [23101024]
// ============================================================

// Both employer and student can suggest contract changes.
const addSuggestion = asyncHandler(async (req, res) => {
  const contract = await findAuthorizedContract(
    req.params.id,
    req.user
  );

  verifyEditable(contract);
  verifyRevision(contract, req.body?.revision);

  await verifyHiredApplication(contract);

  if (
    ![
      "Under Review",
      "Changes Requested",
      "Awaiting Confirmation",
    ].includes(contract.status)
  ) {
    throw new HttpError(
      409,
      "The contract must be shared before suggesting changes."
    );
  }

  const message = z.string()
    .trim()
    .min(1)
    .max(3000)
    .parse(req.body?.message);

  if (contract.suggestions.length >= 200) {
    throw new HttpError(
      409,
      "The contract suggestion limit has been reached."
    );
  }

  contract.suggestions.push({
    authorId: req.user.userId,
    authorRole: req.user.role,
    message,
    revision: contract.revision,
  });

  // Any new change request cancels pending confirmations.
  invalidateConfirmations(contract);

  contract.status = "Changes Requested";

  await saveContract(contract);

  res.json({ contract });
});

// Allows employers to mark a change request as addressed.
const resolveSuggestion = asyncHandler(async (req, res) => {
  const contract = await findAuthorizedContract(
    req.params.id,
    req.user
  );

  verifyEditable(contract);
  verifyRevision(contract, req.body?.revision);

  await verifyHiredApplication(contract);

  validateId(req.params.suggestionId);

  const suggestion = contract.suggestions.id(
    req.params.suggestionId
  );

  if (!suggestion) {
    throw new HttpError(404, "Suggestion not found.");
  }

  suggestion.resolvedAt = new Date();

  await saveContract(contract);

  res.json({ contract });
});

// ============================================================
// REQUEST FINAL CONFIRMATION [23101024]
// ============================================================

// Moves the reviewed contract to its signature stage.
const requestConfirmation = asyncHandler(async (req, res) => {
  const contract = await findAuthorizedContract(
    req.params.id,
    req.user
  );

  verifyEditable(contract);
  verifyRevision(contract, req.body?.revision);

  await verifyHiredApplication(contract);

  if (contract.status !== "Under Review") {
    throw new HttpError(
      409,
      "The contract must be under review first."
    );
  }

  verifyReviewReady(contract);

  contract.status = "Awaiting Confirmation";

  await saveContract(contract);

  res.json({ contract });
});

module.exports = {
  createContract,
  getContracts,
  getContractById,
  updateContract,
  sendForReview,
  addSuggestion,
  resolveSuggestion,
  requestConfirmation,
};