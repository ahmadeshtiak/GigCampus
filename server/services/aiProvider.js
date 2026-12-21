// Shared LLM transport for Student Pro features (AI profile summary).
// The provider order mirrors services/aiEnhancer.js (Feature 3) but lives in its own module
// so Feature 1 can evolve its prompt/schema without touching the employer gig flow.
const HttpError = require("../utils/httpError");

const timeout = () => Number(process.env.AI_TIMEOUT_MS) || 30000;

async function fetchJson(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout());
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) {
      console.error(`[ai-summary] provider responded ${response.status}`);
      if (response.status === 429) {
        throw new HttpError(429, "The AI service is busy right now. Please try again in a minute.");
      }
      throw new HttpError(502, "The AI service could not process this request. Please try again.");
    }
    return await response.json();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error.name === "AbortError") {
      throw new HttpError(504, "The AI service took too long to respond. Please try again.");
    }
    console.error("[ai-summary] request failed:", error.message);
    throw new HttpError(502, "Could not reach the AI service. Please try again.");
  } finally {
    clearTimeout(timer);
  }
}

// "mock" is a local deterministic generator used by the service, so no key is needed offline.
function resolveProvider() {
  const wanted = (process.env.AI_PROVIDER || "").toLowerCase();
  if (wanted === "mock") {
    if (process.env.NODE_ENV === "production") {
      throw new HttpError(503, "AI profile summaries are not configured.");
    }
    return "mock";
  }
  if (wanted === "gemini" && process.env.GEMINI_API_KEY) return "gemini";
  if (wanted === "openai" && process.env.OPENAI_API_KEY) return "openai";
  if (!wanted && process.env.GEMINI_API_KEY) return "gemini";
  if (!wanted && process.env.OPENAI_API_KEY) return "openai";
  throw new HttpError(503, "AI profile summaries are not configured yet. Please contact support.");
}

// Returns the raw model text. JSON mode is requested where the provider supports it.
async function callModel({ system, user, temperature = 0.5 }) {
  return (await callModelWithProvider({ system, user, temperature })).text;
}

async function callModelWithProvider({ system, user, temperature = 0.5 }) {
  const provider = resolveProvider();
  // The mock provider is not a network call: the calling service answers with its own
  // deterministic generator, so it only reports which provider is active.
  if (provider === "mock") return { text: "", provider };
  if (provider === "gemini") {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const data = await fetchJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { temperature, responseMimeType: "application/json" },
        }),
      }
    );
    const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
    return { text, provider };
  }

  const data = await fetchJson("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  return { text: data?.choices?.[0]?.message?.content || "", provider };
}

module.exports = { resolveProvider, callModel, callModelWithProvider };
