// 23101106-CV Builder — the EXTERNAL AI grammar & spelling checker.
// This is the file that actually talks to LanguageTool over HTTP (checkWithLanguageTool).
// Things to tweak live: WEAK_PHRASES (auto-rewrite rules), BUZZWORDS, CASUAL_MARKERS (reported
// only), and the tone labels at the bottom of analyzeTone().
// MODULE 1 / FEATURE 1 (freemium, Student Pro): LanguageTool grammar + tone rewrite.
//
// Two independent halves so the feature still works when the external API is down:
//   1. LanguageTool HTTP API  -> spelling / grammar / punctuation matches (external service).
//   2. Local tone analysis    -> weak phrasing, passive voice, buzzwords, sentence length.
// The rewrite endpoint applies the safest fixes automatically and reports every change, so a
// student can see exactly what the paid rewrite altered before saving it to their CV.
const axios = require("axios");

const LANGUAGETOOL_URL = process.env.LANGUAGETOOL_URL || "https://api.languagetool.org/v2/check";
const MAX_TEXT_LENGTH = 6000;

// Weak / padded phrasing that a professional CV summary should not use.
// `to` is the safe literal replacement used by the automatic rewrite.
const WEAK_PHRASES = [
  { from: /\bin order to\b/gi, to: "to", reason: "wordy" },
  { from: /\bdue to the fact that\b/gi, to: "because", reason: "wordy" },
  { from: /\bat this point in time\b/gi, to: "now", reason: "wordy" },
  { from: /\bcurrently now\b/gi, to: "currently", reason: "redundant" },
  // First person is reported, never deleted: removing "I am" mid-sentence leaves the CV
  // grammatically broken, so that rewrite is left to "Refine with AI" or the student.
  {
    from: /\b(?:I|I'm|I've|my|me)\b/g,
    to: null,
    reason: "first person",
    suggestion: "Start each line with an action verb or noun phrase; CV summaries usually drop \"I\" and \"my\".",
  },
  { from: /\bvery\s+(?=[a-z])/gi, to: "", reason: "filler" },
  { from: /\breally\s+(?=[a-z])/gi, to: "", reason: "filler" },
  { from: /\bkind of\b/gi, to: "", reason: "filler" },
  { from: /\bsort of\b/gi, to: "", reason: "filler" },
  { from: /\ba lot of\b/gi, to: "many", reason: "wordy" },
  { from: /\bstuff\b/gi, to: "work", reason: "informal" },
  { from: /\bthings\b/gi, to: "tasks", reason: "informal" },
  { from: /\butilize\b/gi, to: "use", reason: "wordy" },
  { from: /\butilized\b/gi, to: "used", reason: "wordy" },
  { from: /\bhelped out\b/gi, to: "helped", reason: "wordy" },
  { from: /\bbe responsible for\b/gi, to: "lead", reason: "wordy" },
  { from: /\bworked on\b/gi, to: "built", reason: "weak verb" },
];

// Phrases that are only reported (removing them automatically would lose meaning).
const BUZZWORDS = [
  "passionate", "hardworking", "hard-working", "team player", "go-getter",
  "synergy", "hit the ground running", "think outside the box", "results-driven",
  "self-starter", "guru", "ninja", "rockstar", "dynamic individual",
];

const CASUAL_MARKERS = ["gonna", "wanna", "cool", "awesome", "tons", "super", "guys", "etc."];

// Regular participles end in -ed/-en; the common irregular ones a CV uses are listed too.
const IRREGULAR_PARTICIPLES = "built|made|written|done|given|taken|shown|run|led|set|held|sent|found|drawn|chosen|driven|grown|known|seen|spoken|won";
const PASSIVE_PATTERN = new RegExp(
  `\\b(?:was|were|is|are|been|being|be)\\s+((?:[a-z]+ed|[a-z]+en|${IRREGULAR_PARTICIPLES}))\\b(?:\\s+by\\b)?`,
  "i"
);
const SENTENCE_SPLIT = /(?<=[.!?])\s+/;

const normalizeWhitespace = (text) => String(text || "").replace(/[ \t]{2,}/g, " ").replace(/\s+([,.;:!?])/g, "$1");

function splitSentences(text) {
  return String(text || "")
    .split(SENTENCE_SPLIT)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

const countWords = (text) =>
  String(text || "").trim().split(/\s+/).filter((word) => /[A-Za-z0-9]/.test(word)).length;

// ---------------------------------------------------------------- LanguageTool

// 23101106-CV Builder: the ONE place the external LanguageTool API is called.
// Change LANGUAGETOOL_URL (or the env var) to switch the grammar provider.
// Calls LanguageTool. Returns { matches, available }. A network failure is reported instead of
// thrown so the tone half of the feature keeps working for paying students.
async function checkWithLanguageTool(text, { language = "en-US", poster } = {}) {
  const send = poster || ((url, params, config) => axios.post(url, params, config));
  try {
    const params = new URLSearchParams({ text, language, level: "picky" });
    const response = await send(LANGUAGETOOL_URL, params, {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: Number(process.env.LANGUAGETOOL_TIMEOUT_MS) || 15000,
    });
    const matches = Array.isArray(response?.data?.matches) ? response.data.matches : [];
    return {
      available: true,
      matches: matches
        .filter((match) => Number.isInteger(match.offset) && Number.isInteger(match.length))
        .map((match) => ({
          message: String(match.message || "Possible issue"),
          shortMessage: String(match.shortMessage || ""),
          offset: match.offset,
          length: match.length,
          ruleId: match.rule?.id || "",
          category: match.rule?.category?.name || "",
          issueType: match.rule?.issueType || "",
          context: match.context?.text || "",
          replacements: (match.replacements || []).slice(0, 3).map((item) => item.value).filter(Boolean),
        })),
    };
  } catch (error) {
    console.error("[grammar] LanguageTool unavailable:", error.message);
    return { available: false, matches: [] };
  }
}

// Applies the first replacement of each match, outermost offsets first, so positions stay valid.
function applyLanguageToolMatches(text, matches) {
  const ordered = [...(matches || [])]
    .filter((match) => match.replacements?.length)
    .sort((a, b) => b.offset - a.offset || b.length - a.length);

  let output = text;
  const applied = [];
  let lastOffset = Infinity;

  for (const match of ordered) {
    if (match.offset + match.length > lastOffset) continue; // overlaps a fix already made
    const original = output.slice(match.offset, match.offset + match.length);
    const replacement = match.replacements[0];
    if (original === replacement) continue;
    output = output.slice(0, match.offset) + replacement + output.slice(match.offset + match.length);
    applied.push({ from: original, to: replacement, reason: match.shortMessage || match.message });
    lastOffset = match.offset;
  }

  return { text: output, applied };
}

// ---------------------------------------------------------------- Local tone analysis

function applyWeakPhraseRewrites(text) {
  let output = String(text || "");
  const changes = [];

  for (const rule of WEAK_PHRASES) {
    if (rule.reason === "ok" || rule.to === null) continue; // report-only rule
    output = output.replace(rule.from, (matched) => {
      const replacement = rule.to;
      if (matched.trim().toLowerCase() !== replacement.trim().toLowerCase()) {
        changes.push({ from: matched.trim(), to: replacement.trim() || "(removed)", reason: rule.reason });
      }
      return replacement;
    });
  }

  // Tidy the spacing the removals above can leave behind (" , " / double spaces / " .").
  output = normalizeWhitespace(output)
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/,\s*,/g, ",")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,;]+/, "")
    .replace(/\s+$/, "")
    // Removing a leading "I am"/"I " can leave a lower-case first letter.
    .replace(/^([a-z])/, (first) => first.toUpperCase());

  return { text: output, changes };
}

function analyzeTone(text) {
  const source = String(text || "").trim();
  const words = countWords(source);
  const sentences = splitSentences(source);
  const issues = [];

  if (!source) {
    return {
      tone: { label: "empty", score: 0, wordCount: 0, sentenceCount: 0, averageSentenceLength: 0 },
      issues: [{ type: "empty", message: "Add some text before checking grammar and tone.", suggestion: "" }],
    };
  }

  for (const rule of WEAK_PHRASES) {
    if (rule.reason === "ok") continue;
    const found = source.match(rule.from);
    if (!found) continue;
    const phrase = found[0].trim();
    const suggestion = rule.suggestion || (rule.to ? `Use “${rule.to}” instead.` : "Remove it.");
    issues.push({
      type: rule.reason,
      message: rule.to === null
        ? `${found.length} first-person word(s) found, starting with “${phrase}”.`
        : `“${phrase}” weakens the sentence (${rule.reason}).`,
      suggestion,
      phrase,
    });
  }

  const lowered = source.toLowerCase();
  const buzzwords = BUZZWORDS.filter((word) => lowered.includes(word));
  if (buzzwords.length) {
    issues.push({
      type: "buzzword",
      message: `Buzzwords detected: ${buzzwords.join(", ")}.`,
      suggestion: "Replace each buzzword with evidence: a project, a metric or a tool you used.",
    });
  }

  const casual = CASUAL_MARKERS.filter((word) => new RegExp(`\\b${word.replace(".", "\\.")}\\b`, "i").test(source));
  if (casual.length) {
    issues.push({
      type: "casual",
      message: `Informal wording: ${casual.join(", ")}.`,
      suggestion: "Use neutral professional wording in a CV.",
    });
  }

  // "is often" / "was open" end in -en/-ed but are not passive verbs.
  const NOT_VERBS = new Set(["often", "even", "when", "then", "open", "broken"]);
  const passive = [...source.matchAll(new RegExp(PASSIVE_PATTERN.source, "gi"))]
    .find((match) => !NOT_VERBS.has(String(match[1] || "").toLowerCase()));
  if (passive) {
    issues.push({
      type: "passive",
      message: `Passive voice: “${passive[0]}”.`,
      suggestion: "Start with an action verb, e.g. “Built…” instead of “Was built…”.",
    });
  }

  const longSentences = sentences.filter((sentence) => countWords(sentence) > 28);
  if (longSentences.length) {
    issues.push({
      type: "length",
      message: `${longSentences.length} sentence(s) are longer than 28 words.`,
      suggestion: "Split them so a recruiter can scan the summary in a few seconds.",
    });
  }

  const averageSentenceLength = sentences.length ? Math.round((words / sentences.length) * 10) / 10 : words;
  const penalties =
    issues.filter((issue) => issue.type !== "length").length * 8 +
    Math.min(20, Math.max(0, Math.round((averageSentenceLength - 24) * 2))) +
    (words > 140 ? 10 : 0);
  const score = Math.max(0, 100 - penalties);

  let label = "professional";
  if (words < 15) label = "too short";
  else if (score < 55) label = "needs work";
  else if (casual.length) label = "casual";
  else if (averageSentenceLength > 28) label = "wordy";
  else if (score >= 85) label = "polished";

  return {
    tone: { label, score, wordCount: words, sentenceCount: sentences.length, averageSentenceLength },
    issues,
  };
}

// ---------------------------------------------------------------- Public API

// 23101106-CV Builder: the full "Check with AI" pipeline, in order:
//   1. applyWeakPhraseRewrites  -> local wordy/filler cleanup
//   2. checkWithLanguageTool    -> external API matches
//   3. applyLanguageToolMatches -> apply the safest fixes
//   4. analyzeTone              -> score + label reported to the student
// Full paid pipeline: LanguageTool matches + a rewritten version + tone report.
async function rewriteText(text, { language = "en-US", poster } = {}) {
  const source = String(text || "");
  if (source.length > MAX_TEXT_LENGTH) {
    return { error: `Text must be ${MAX_TEXT_LENGTH} characters or fewer.` };
  }

  // Tone pass first (it shifts offsets), then LanguageTool runs on that same rewritten text so
  // the match offsets always line up with the string the fixes are applied to.
  const weak = applyWeakPhraseRewrites(source);
  const { matches, available } = await checkWithLanguageTool(weak.text, { language, poster });
  const grammar = applyLanguageToolMatches(weak.text, matches);
  const correctedText = normalizeWhitespace(grammar.text).trim();
  // The tone report always describes the student's original wording.
  const tone = analyzeTone(source);

  return {
    originalText: source,
    correctedText,
    languageToolAvailable: available,
    matches,
    issueCount: matches.length,
    tone: tone.tone,
    issues: tone.issues,
    changes: [...weak.changes, ...grammar.applied],
    changed: correctedText !== source.trim(),
  };
}

module.exports = {
  MAX_TEXT_LENGTH,
  analyzeTone,
  applyWeakPhraseRewrites,
  applyLanguageToolMatches,
  checkWithLanguageTool,
  rewriteText,
  countWords,
  splitSentences,
};
