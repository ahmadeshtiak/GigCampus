const test = require("node:test");
const assert = require("node:assert/strict");

process.env.COPYLEAKS_WEBHOOK_SECRET = "test-secret";
const scans = require("../services/submissionScanService");
const { buildCertificateUrl } = require("../services/certificateImageService");
const { completionBlocker } = require("../controllers/certificateController");

test("code and text files are accepted, archives are not scanned", () => {
  assert.equal(scans.isTextOrCodeFile("main.PY"), true);
  assert.equal(scans.isScannable("report.pdf"), true);
  assert.equal(scans.isScannable("project.zip"), false);
});

test("webhook token is tied to one scan", () => {
  assert.equal(scans.isValidToken("abc", scans.webhookToken("abc")), true);
  assert.equal(scans.isValidToken("abd", scans.webhookToken("abc")), false);
});

test("completed webhook is read, including the AI alert", () => {
  const result = scans.parseCompleted({
    results: { score: { aggregatedScore: 12.4 }, internet: [{ title: "A", url: "https://a.test", matchedWords: 9 }] },
    notifications: { alerts: [{ code: "suspected-ai-text", additionalData: JSON.stringify({ summary: { ai: 0.8 } }) }] },
  });
  assert.equal(result.similarity, 12);
  assert.equal(result.aiPercent, 80);
  assert.equal(result.sources.length, 1);
});

test("certificate URL escapes commas and slashes and is signed", () => {
  const url = buildCertificateUrl(
    { studentName: "A, B", smeName: "R/D Ltd", gigTitle: "Web", startDate: "2026-01-01", completedAt: "2026-03-01", code: "GC-1" },
    { cloudName: "demo", apiSecret: "secret" }
  );
  assert.match(url, /\/s--[\w-]{8}--\//);
  assert.ok(url.includes("A%252C%20B"));
  assert.ok(url.includes("R%252FD"));
});

test("completion needs approved work", () => {
  assert.equal(completionBlocker([{ status: "Approved" }], "Part-time"), "");
  assert.equal(completionBlocker([], "Internship"), "");
  assert.notEqual(completionBlocker([], "Part-time"), "");
  assert.notEqual(completionBlocker([{ status: "Submitted" }], "Internship"), "");
});
