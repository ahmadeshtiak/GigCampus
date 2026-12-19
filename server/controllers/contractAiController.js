// MODULE 3 / FEATURE 3
// Contract AI Assistance Controller [23101024]

const { z } = require("zod");

const asyncHandler = require("../utils/asyncHandler");

const {
  suggestContractText,
} = require("../services/contractAiService");

const {
  findAuthorizedContract,
  verifyHiredApplication,
  verifyRevision,
  verifyEditable,
} = require("../utils/contractAccess");

// ============================================================
// AI REQUEST VALIDATION [23101024]
// ============================================================

// Validates the AI assistance mode and optional editor content.
const aiRequestSchema = z.object({
  revision: z.number().int().positive(),

  mode: z.enum([
    "draft",
    "grammar",
    "enhance",
  ]),

  projectDetails: z.string()
    .trim()
    .min(1)
    .max(20000)
    .optional(),

  terms: z.string()
    .trim()
    .max(20000)
    .optional(),
}).strict();

// ============================================================
// GENERATE AI CONTRACT SUGGESTIONS [23101024]
// ============================================================

const assistContract = asyncHandler(async (req, res) => {
  // Validate incoming request data.
  const input = aiRequestSchema.parse(req.body);

  // Verify that the logged-in employer owns this contract.
  const contract = await findAuthorizedContract(
    req.params.id,
    req.user
  );

  // Finalized contracts cannot receive AI modifications.
  verifyEditable(contract);

  // Prevent AI assistance for outdated contract revisions.
  verifyRevision(contract, input.revision);

  // Verify that the student is still hired.
  await verifyHiredApplication(contract);

  // Use the existing saved contract details unless the employer
  // has supplied updated text from the contract editor.
  const suggestion = await suggestContractText({
    mode: input.mode,

    projectTitle: contract.projectTitle,

    projectDetails:
      input.projectDetails ?? contract.projectDetails,

    terms:
      input.terms ?? contract.terms,
  });

  // Return suggestions without saving the contract.
  // The employer must review and explicitly save the changes.
  res.json({
    revision: contract.revision,
    mode: input.mode,
    suggestion,
  });
});

module.exports = {
  assistContract,
};