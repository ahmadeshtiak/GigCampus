// MODULE 3 / FEATURE 3
// Digital Contract Signing and Finalization [23101024]

const ContractArtifact = require(
  "../models/ContractArtifact"
);

const User = require("../models/User");

const asyncHandler = require(
  "../utils/asyncHandler"
);

const HttpError = require("../utils/httpError");

const {
  findAuthorizedContract,
  verifyRevision,
  verifyHiredApplication,
  saveContract,
} = require("../utils/contractAccess");

const {
  normalizeSignature,
  generateContractPdf,
} = require("../services/contractPdfService");

// ============================================================
// SIGNING HELPERS [23101024]
// ============================================================

// Each participant may only manage their own signature.
function signatureField(user) {
  if (user.role === "employer") {
    return "employerSignature";
  }

  if (user.role === "student") {
    return "studentSignature";
  }

  throw new HttpError(403, "Access denied.");
}

// Signatures are accepted only during confirmation.
function verifySigningStage(contract) {
  if (contract.status !== "Awaiting Confirmation") {
    throw new HttpError(
      409,
      "This contract is not accepting signatures."
    );
  }
}

// Confirms that a signature belongs to the current revision.
function isConfirmed(signature, revision) {
  return Boolean(
    signature?.fileId &&
    signature?.confirmedAt &&
    signature.revision === revision
  );
}

// Checks whether both parties confirmed the same revision.
function bothConfirmed(contract) {
  return (
    isConfirmed(
      contract.employerSignature,
      contract.revision
    ) &&
    isConfirmed(
      contract.studentSignature,
      contract.revision
    )
  );
}

// Retrieves a private signature belonging to this contract.
async function getSignatureArtifact(
  contract,
  field
) {
  const signature = contract[field];

  const artifact = await ContractArtifact.findOne({
    _id: signature?.fileId,
    contractId: contract._id,
    revision: contract.revision,
    kind: field,
  }).select("+data");

  if (!artifact) {
    throw new HttpError(
      409,
      "A required signature image is unavailable."
    );
  }

  return Buffer.from(artifact.data);
}

// ============================================================
// UPLOAD HANDWRITTEN SIGNATURE [23101024]
// ============================================================

const uploadSignature = asyncHandler(
  async (req, res) => {
    const contract =
      await findAuthorizedContract(
        req.params.id,
        req.user
      );

    verifySigningStage(contract);

    verifyRevision(
      contract,
      Number(req.body?.revision)
    );

    await verifyHiredApplication(contract);

    const field = signatureField(req.user);

    // A confirmed signature cannot be replaced.
    if (contract[field]?.confirmedAt) {
      throw new HttpError(
        409,
        "You have already confirmed this revision."
      );
    }

    if (!req.file) {
      throw new HttpError(
        400,
        "Please select a signature image."
      );
    }

    // Decode and validate the uploaded signature.
    const image = normalizeSignature(
      req.file.buffer
    );

    // Store the signature privately in MongoDB.
    const artifact = await ContractArtifact.create({
      contractId: contract._id,

      revision: contract.revision,

      kind: field,

      contentType: "image/png",

      data: image,
    });

    // Link the image to the current contract revision.
    contract[field] = {
      fileId: artifact._id,

      uploadedAt: new Date(),

      confirmedAt: null,

      revision: contract.revision,
    };

    await saveContract(contract);

    res.json({
      message: "Signature uploaded successfully.",
      contract,
    });
  }
);

// ============================================================
// FINALIZE CONTRACT AND GENERATE PDF [23101024]
// ============================================================

async function finishFinalization(contract) {
  // Avoid generating another PDF if already finalized.
  if (contract.status === "Finalized") {
    return contract;
  }

  if (
    contract.status !== "Finalizing" ||
    !bothConfirmed(contract)
  ) {
    throw new HttpError(
      409,
      "Both parties must confirm before finalization."
    );
  }

  // One permanent PDF artifact per contract.
  // The contract ID is reused as the PDF artifact ID
  // to prevent duplicate finalized PDFs.
  const pdfFilter = {
    _id: contract._id,

    contractId: contract._id,

    revision: contract.revision,

    kind: "pdf",
  };

  try {
    const existingPdf =
      await ContractArtifact.findOne(
        pdfFilter
      ).select("_id");

    if (!existingPdf) {
      const [
        employer,
        student,
        employerImage,
        studentImage,
      ] = await Promise.all([
        User.findById(
          contract.employerId
        ).select("name"),

        User.findById(
          contract.studentId
        ).select("name"),

        getSignatureArtifact(
          contract,
          "employerSignature"
        ),

        getSignatureArtifact(
          contract,
          "studentSignature"
        ),
      ]);

      if (!employer || !student) {
        throw new Error(
          "Contract participant not found."
        );
      }

      const pdf = await generateContractPdf({
        contract,

        employerName: employer.name,

        studentName: student.name,

        employerImage,

        studentImage,
      });

      try {
        // Store the finished PDF privately.
        await ContractArtifact.create({
          ...pdfFilter,

          contentType: "application/pdf",

          data: pdf,
        });

      } catch (error) {
        // Another simultaneous finalization request
        // may already have created the same PDF.
        if (
          error.code !== 11000 ||
          !(await ContractArtifact.exists(
            pdfFilter
          ))
        ) {
          throw error;
        }
      }
    }

  } catch (error) {
    // Preserve both confirmations if PDF generation fails.
    // The contract remains locked in Finalizing status.
    console.error(
      "[contracts] PDF finalization failed:",
      error.name
    );

    throw new HttpError(
      503,
      "Both confirmations are saved. PDF generation failed temporarily. Retry finalization."
    );
  }

  // Permanently finalize the saved contract revision.
  contract.pdfFileId = contract._id;

  contract.finalizedAt = new Date();

  contract.status = "Finalized";

  await saveContract(contract);

  return contract;
}

// ============================================================
// CONFIRM AGREEMENT [23101024]
// ============================================================

const confirmContract = asyncHandler(
  async (req, res) => {
    const contract =
      await findAuthorizedContract(
        req.params.id,
        req.user
      );

    verifyRevision(
      contract,
      req.body?.revision
    );

    // Confirmation must be an explicit user action.
    if (req.body?.accepted !== true) {
      throw new HttpError(
        400,
        "You must explicitly accept the contract."
      );
    }

    if (contract.status === "Finalized") {
      return res.json({ contract });
    }

    if (contract.status === "Finalizing") {
      const finalized =
        await finishFinalization(contract);

      return res.json({
        contract: finalized,
      });
    }

    verifySigningStage(contract);

    await verifyHiredApplication(contract);

    const field = signatureField(req.user);

    const signature = contract[field];

    // Each party must upload their signature first.
    if (
      !signature?.fileId ||
      signature.revision !== contract.revision
    ) {
      throw new HttpError(
        409,
        "Upload your signature before confirming."
      );
    }

    // Ensure the linked signature image really exists.
    await getSignatureArtifact(
      contract,
      field
    );

    if (!signature.confirmedAt) {
      signature.confirmedAt = new Date();
    }

    // Lock the contract once both parties have agreed.
    if (bothConfirmed(contract)) {
      contract.status = "Finalizing";
    }

    // Optimistic concurrency prevents simultaneous requests
    // from silently overwriting another user's confirmation.
    await saveContract(contract);

    if (contract.status === "Finalizing") {
      await finishFinalization(contract);
    }

    res.json({
      message:
        contract.status === "Finalized"
          ? "Contract finalized successfully."
          : "Confirmation saved successfully.",

      contract,
    });
  }
);

// ============================================================
// RETRY PDF FINALIZATION [23101024]
// ============================================================

// Either authorized participant can retry PDF generation
// without uploading or confirming their signatures again.
const retryFinalization = asyncHandler(
  async (req, res) => {
    const contract =
      await findAuthorizedContract(
        req.params.id,
        req.user
      );

    verifyRevision(
      contract,
      req.body?.revision
    );

    const finalized =
      await finishFinalization(contract);

    res.json({
      contract: finalized,
    });
  }
);

// ============================================================
// DOWNLOAD FINALIZED CONTRACT [23101024]
// ============================================================

const downloadContractPdf = asyncHandler(
  async (req, res) => {
    // Only the original employer or student may download.
    const contract =
      await findAuthorizedContract(
        req.params.id,
        req.user
      );

    if (
      contract.status !== "Finalized" ||
      !contract.pdfFileId
    ) {
      throw new HttpError(
        409,
        "The contract has not been finalized."
      );
    }

    const artifact =
      await ContractArtifact.findOne({
        _id: contract.pdfFileId,

        contractId: contract._id,

        revision: contract.revision,

        kind: "pdf",
      }).select("+data");

    if (!artifact) {
      throw new HttpError(
        404,
        "Finalized PDF not found."
      );
    }

    // Prevent private contracts from being publicly cached.
    res.set("Cache-Control", "private, no-store");

    res.set("X-Content-Type-Options", "nosniff");

    res.set(
      "Content-Type",
      "application/pdf"
    );

    res.set(
      "Content-Disposition",
      `attachment; filename="GigCampus-Contract-${contract._id}.pdf"`
    );

    res.send(Buffer.from(artifact.data));
  }
);

module.exports = {
  uploadSignature,
  confirmContract,
  retryFinalization,
  downloadContractPdf,
};