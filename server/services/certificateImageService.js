// Draws certificate text on a template with Cloudinary URL transformations [23201097].
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const TEMPLATE_ID = "gigcampus/certificate_template_v1";
const TEMPLATE_PATH = path.resolve(__dirname, "../assets/certificate-template.png");

const sha1 = (text, encoding) => crypto.createHash("sha1").update(text).digest(encoding);
let templateReady = false;

function config() {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

// Uploads the blank template once. overwrite=false keeps an existing (or customised) template.
async function ensureTemplate({ cloudName, apiKey, apiSecret }) {
  if (templateReady) return;
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = sha1(`overwrite=false&public_id=${TEMPLATE_ID}&timestamp=${timestamp}${apiSecret}`, "hex");
  const form = new FormData();
  form.append("file", new Blob([await fs.readFile(TEMPLATE_PATH)], { type: "image/png" }), "certificate-template.png");
  Object.entries({ public_id: TEMPLATE_ID, overwrite: "false", timestamp, api_key: apiKey, signature })
    .forEach(([key, value]) => form.append(key, String(value)));
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST", body: form, signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`Cloudinary upload failed (${response.status}).`);
  templateReady = true;
}

// Cloudinary reads "," and "/" as syntax, so those two must be encoded twice.
const escapeText = (text) =>
  encodeURIComponent(text).replace(/%2C/g, "%252C").replace(/%2F/g, "%252F");

const textLayer = (text, { size, y, color = "1f2547", bold = false }) =>
  `l_text:Arial_${size}${bold ? "_bold" : ""}_center:${escapeText(text)},co_rgb:${color},c_fit,w_1300/fl_layer_apply,g_north,y_${y}`;

const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" });

function buildCertificateUrl({ studentName, smeName, gigTitle, startDate, completedAt, code }, { cloudName, apiSecret }) {
  const transformation = [
    textLayer(studentName, { size: 72, y: 395, bold: true }),
    textLayer(gigTitle, { size: 40, y: 600, bold: true }),
    textLayer(smeName, { size: 44, y: 765, color: "3f4fc0", bold: true }),
    textLayer(`${formatDate(startDate)} to ${formatDate(completedAt)}`, { size: 30, y: 870 }),
    textLayer(`Certificate ID ${code}`, { size: 22, y: 1030, color: "6b7085" }),
  ].join("/");
  const signed = `${transformation}/${TEMPLATE_ID}.png`;
  const signature = sha1(signed + apiSecret, "base64").replace(/\+/g, "-").replace(/\//g, "_").slice(0, 8);
  return `https://res.cloudinary.com/${cloudName}/image/upload/s--${signature}--/${signed}`;
}

// Returns a URL only after Cloudinary has actually rendered it.
async function createCertificateImage(details) {
  const settings = config();
  if (!settings) throw new Error("Cloudinary is not configured.");
  await ensureTemplate(settings);
  const url = buildCertificateUrl(details, settings);
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) {
    templateReady = false;
    throw new Error(`Cloudinary render failed (${response.status}): ${response.headers.get("x-cld-error") || "no details"}`);
  }
  return url;
}

module.exports = { config, buildCertificateUrl, createCertificateImage };
