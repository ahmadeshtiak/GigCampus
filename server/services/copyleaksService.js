// Thin Copyleaks API client [23201097]. Docs: https://docs.copyleaks.com
const LOGIN_URL = "https://id.copyleaks.com/v3/account/login/api";
const API_URL = "https://api.copyleaks.com/v3";

let cachedToken = { value: "", expiresAt: 0 };

async function call(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Copyleaks request failed (${response.status}).`);
  return response;
}

async function getToken() {
  if (cachedToken.expiresAt > Date.now()) return cachedToken.value;
  const response = await call(LOGIN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: process.env.COPYLEAKS_EMAIL, key: process.env.COPYLEAKS_API_KEY }),
  });
  const data = await response.json();
  cachedToken = { value: data.access_token, expiresAt: Date.now() + 60 * 60 * 1000 };
  return cachedToken.value;
}

// Results arrive later on the webhook URL, so this only queues the scan.
async function submitFile({ scanId, filename, buffer, webhookUrl, sandbox }) {
  const token = await getToken();
  await call(`${API_URL}/scans/submit/file/${scanId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      base64: buffer.toString("base64"),
      filename,
      properties: {
        sandbox,
        webhooks: { status: webhookUrl },
        aiGeneratedText: { detect: true },
      },
    }),
  });
}

module.exports = { submitFile };
