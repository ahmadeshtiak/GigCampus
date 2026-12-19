// MODULE 3 / FEATURE 3
// Private Contract File Storage [23101024]

const mongoose = require("mongoose");

const { Schema } = mongoose;

// Maximum size keeps each file within MongoDB's document size limit.
const MAX_FILE_SIZE = 12 * 1024 * 1024;

const contractArtifactSchema = new Schema(
  {
    // Links the stored file to its original contract.
    contractId: {
      type: Schema.Types.ObjectId,
      ref: "Contract",
      required: true,
      index: true,
    },

    // Files belong to a specific contract revision.
    revision: {
      type: Number,
      required: true,
      min: 1,
    },

    // Identifies the purpose of the stored file.
    kind: {
      type: String,
      enum: [
        "employerSignature",
        "studentSignature",
        "pdf",
      ],
      required: true,
    },

    contentType: {
      type: String,
      enum: [
        "image/png",
        "application/pdf",
      ],
      required: true,
    },

    // Binary data is excluded from ordinary database queries.
    // Controllers must explicitly request it for authorized access.
    data: {
      type: Buffer,
      required: true,
      select: false,
      validate: {
        validator: (value) =>
          value.length > 0 &&
          value.length <= MAX_FILE_SIZE,

        message: "Contract file exceeds the allowed size.",
      },
    },
  },

  {
    timestamps: true,
  }
);

// Helps locate artifacts belonging to a contract revision.
contractArtifactSchema.index({
  contractId: 1,
  revision: 1,
  kind: 1,
});

module.exports = mongoose.model(
  "ContractArtifact",
  contractArtifactSchema
);