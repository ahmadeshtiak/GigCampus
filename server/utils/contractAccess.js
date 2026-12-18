// MODULE 3 / FEATURE 3
// Contract Access Control [23101024]

const mongoose = require("mongoose");
const Contract = require("../models/Contract");
const Application = require("../models/Application");
const Gig = require("../models/Gig");
const HttpError = require("./httpError");

// Checks whether an ID is a valid MongoDB ObjectId.
function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, "Invalid identifier.");
  }
}

// Creates a database filter based on the logged-in user's role.
// This prevents users from viewing contracts belonging to others.
function participantFilter(user) {
  if (user.role === "employer") {
    return { employerId: user.userId };
  }

  if (user.role === "student") {
    return { studentId: user.userId };
  }

  throw new HttpError(403, "Access denied.");
}

// Retrieves a contract only if the current user is one of its parties.
async function findAuthorizedContract(id, user) {
  validateId(id);

  const filter = {
    _id: id,
    ...participantFilter(user),
  };

  // Students only see contracts that have been shared for review.
  if (user.role === "student") {
    filter.status = { $ne: "Draft" };
  }

  const contract = await Contract.findOne(filter);

  if (!contract) {
    throw new HttpError(404, "Contract not found.");
  }

  return contract;
}

// Confirms that a contract's application still belongs to
// a hired student and the original employer.
async function verifyHiredApplication(contract) {
  const application = await Application.findOne({
    _id: contract.applicationId,
    studentId: contract.studentId,
    gigId: contract.gigId,
    status: "Hired",
  });

  const gig = await Gig.findOne({
    _id: contract.gigId,
    employerId: contract.employerId,
  });

  if (!application || !gig) {
    throw new HttpError(
      409,
      "This contract requires an active hired application."
    );
  }
}

// Prevents a user from editing or confirming an outdated revision.
function verifyRevision(contract, revision) {
  if (
    !Number.isInteger(revision) ||
    contract.revision !== revision
  ) {
    throw new HttpError(
      409,
      "The contract has changed. Refresh and try again."
    );
  }
}

// Finalizing and finalized contracts cannot be edited.
function verifyEditable(contract) {
  if (
    ["Finalizing", "Finalized"].includes(contract.status)
  ) {
    throw new HttpError(
      409,
      "This contract is locked."
    );
  }
}

// Saves the contract while handling simultaneous updates safely.
async function saveContract(contract) {
  try {
    await contract.save();
    return contract;
  } catch (error) {
    if (error.name === "VersionError") {
      throw new HttpError(
        409,
        "Another user updated the contract. Refresh and try again."
      );
    }

    throw error;
  }
}

module.exports = {
  validateId,
  participantFilter,
  findAuthorizedContract,
  verifyHiredApplication,
  verifyRevision,
  verifyEditable,
  saveContract,
};