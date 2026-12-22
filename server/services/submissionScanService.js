const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const SubmissionScan = require("../models/SubmissionScan");
const copyleaks = require("./copyleaksService");

const uploadDir = path.resolve(__dirname, "../uploads/milestones");

const CODE_EXTENSIONS = [
  ".js", ".jsx", ".ts", ".tsx", ".py", ".java", ".c", ".h", ".cpp", ".cc", ".hpp", ".cs", ".go",
  ".rb", ".php", ".swift", ".kt", ".rs", ".scala", ".sql", ".sh", ".css", ".html", ".m", ".r", ".dart",
];
const TEXT_EXTENSIONS = [".txt", ".md"];
const DOCUMENT_EXTENSIONS = [".pdf", ".doc", ".docx"];

const extensionOf = (name) => path.extname(String(name)).toLowerCase();
const isTextOrCodeFile = (name) => [...CODE_EXTENSIONS, ...TEXT_EXTENSIONS].includes(extensionOf(name));
const isScannable = (name) => isTextOrCodeFile(name) || DOCUMENT_EXTENSIONS.includes(extensionOf(name));

// "copyleaks", "mock", or "" (scanner switched off).
function provider() {
  const value = String(process.env.PLAGIARISM_PROVIDER || "").toLowerCase();
  return ["copyleaks", "mock"].includes(value) ? value : "";
}

const waitMinutes = () => Number(process.env.COPYLEAKS_WAIT_MINUTES) || 15;

function webhookToken(scanId) {
  return crypto.createHmac("sha256", process.env.COPYLEAKS_WEBHOOK_SECRET || "").update(scanId).digest("hex");
}

function isValidToken(scanId, token) {
  const expected = Buffer.from(webhookToken(scanId));
  const given = Buffer.from(String(token || ""));
  return Boolean(process.env.COPYLEAKS_WEBHOOK_SECRET) &&
    given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

// Creates (or restarts) the scan record for a submitted file and sends the file to the scanner.
async function startScan(milestoneId, { storedFilename, originalFilename }) {
  const active = provider();
  if (!active) return null;

  const scanId = crypto.randomBytes(16).toString("hex");
  const scan = await SubmissionScan.findOneAndUpdate(
    { milestoneId, storedFilename },
    {
      $set: {
        scanId, provider: active, status: "Pending", similarity: null, aiPercent: null,
        aiChecked: false, sources: [], message: "",
        sandbox: active === "copyleaks" && process.env.COPYLEAKS_SANDBOX !== "false",
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const finish = async (fields) => {
    scan.set(fields);
    await scan.save();
    return scan;
  };

  if (!isScannable(originalFilename)) {
    return finish({ status: "Skipped", message: "This file type (for example ZIP or image) is not scanned. Check it manually." });
  }
  if (active === "mock") {
    return finish({ status: "Completed", similarity: 0, aiPercent: 0, aiChecked: true, message: "Demo mode: no real scan was run." });
  }

  try {
    const base = String(process.env.COPYLEAKS_WEBHOOK_BASE_URL || "").replace(/\/+$/, "");
    if (!base || !process.env.COPYLEAKS_WEBHOOK_SECRET) throw new Error("Copyleaks webhook settings are missing.");
    await copyleaks.submitFile({
      scanId,
      filename: originalFilename,
      buffer: await fs.readFile(path.join(uploadDir, path.basename(storedFilename))),
      webhookUrl: `${base}/api/scans/webhook/{STATUS}/${scanId}/${webhookToken(scanId)}`,
      sandbox: scan.sandbox,
    });
  } catch (error) {
    console.error("[scan] submission failed:", error.message);
    return finish({ status: "Failed", message: "The file could not be sent to the scanner. You can retry." });
  }
  return scan;
}

// Turns a Copyleaks "completed" webhook into the fields we store.
function parseCompleted(payload) {
  const alerts = payload?.notifications?.alerts || [];
  const aiAlert = alerts.find((alert) => alert.code === "suspected-ai-text");
  let aiPercent = null;
  if (aiAlert) {
    try {
      const data = JSON.parse(aiAlert.additionalData);
      const ai = (data.summary || data.Summary)?.ai ?? (data.summary || data.Summary)?.Ai;
      if (Number.isFinite(ai)) aiPercent = Math.round(ai * 100);
    } catch { /* keep the flag without a percentage */ }
  }
  const aiUnavailable = alerts.some((alert) => /^ai-detection|file-type-not-supported/.test(alert.code || ""));
  return {
    status: "Completed",
    similarity: Math.round(payload?.results?.score?.aggregatedScore || 0),
    aiPercent: aiAlert ? aiPercent : (aiUnavailable ? null : 0),
    aiChecked: Boolean(aiAlert) || !aiUnavailable,
    sources: (payload?.results?.internet || []).slice(0, 5).map(({ title, url, matchedWords }) => ({ title, url, matchedWords })),
    message: aiUnavailable && !aiAlert ? "AI detection was not available for this file." : "",
  };
}

module.exports = {
  provider, waitMinutes, isTextOrCodeFile, isScannable, isValidToken, webhookToken, startScan, parseCompleted,
};
