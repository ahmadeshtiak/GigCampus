// MODULE 3 / FEATURE 3
// Contract AI Service Tests [23101024]

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  suggestContractText,
} = require("../services/contractAiService");

// Example contract text for testing.
const input = {
  mode: "grammar",
  projectTitle: "Website",
  projectDetails: "Build a responsive web page.",
  terms: "Deliver the agreed files.",
};

// Tests the AI service without making a real external API call.
test(
  "returns validated AI contract suggestions",
  async (t) => {
    const previousKey = process.env.OPENROUTER_API_KEY;

    // Use a fake key so real API credits are not consumed.
    process.env.OPENROUTER_API_KEY = "test-only-key";

    // Restore the original environment variable after testing.
    t.after(() => {
      if (previousKey === undefined) {
        delete process.env.OPENROUTER_API_KEY;
      } else {
        process.env.OPENROUTER_API_KEY = previousKey;
      }
    });

    // Simulate a successful OpenRouter API response.
    t.mock.method(
      globalThis,
      "fetch",
      async (url, options) => {
        assert.equal(
          url,
          "https://openrouter.ai/api/v1/chat/completions"
        );

        assert.equal(
          options.headers.Authorization,
          "Bearer test-only-key"
        );

        return {
          ok: true,

          json: async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    projectDetails:
                      "Build a responsive web page.",

                    terms:
                      "Deliver the agreed files.",
                  }),
                },
              },
            ],
          }),
        };
      }
    );

    const result = await suggestContractText(input);

    // Verify that the AI-generated content was parsed correctly.
    assert.deepEqual(result, {
      projectDetails: input.projectDetails,
      terms: input.terms,
    });
  }
);