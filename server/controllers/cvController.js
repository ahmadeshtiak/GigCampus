// 23101106-CV Builder — MODULE 1 / FEATURE 1. Every request about the CV lands here.
//   getCV       -> student opens the CV Builder and the form is filled
//   saveCV      -> student presses Save (this writes the MongoDB document)
//   checkGrammar-> "Check with AI", the external LanguageTool grammar & spelling check
//   generateSummary / refineCvText -> the paid AI writing helpers that sit next to it
const mongoose = require("mongoose");
const CV = require("../models/CV");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const {
  DEFAULT_TEMPLATE,
  findTemplate,
  templateAccessible,
  templatesForPlan,
} = require("../constants/cvTemplates");
const { rewriteText, MAX_TEXT_LENGTH } = require("../services/grammarToneService");
const { generateProfileSummary, TONES } = require("../services/profileSummaryService");
const { refineText, MAX_TEXT_LENGTH: MAX_REFINE_LENGTH } = require("../services/aiRewriteService");
const { subscriptionFor } = require("../middleware/requirePro");

// ---------------------------------------------------------------- Free tier

const getCV = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.userId)) {
    throw new HttpError(400, "Invalid user id.");
  }
  if (String(req.user.userId) !== String(req.params.userId)) {
    throw new HttpError(403, "You can only view your own CV.");
  }
  const cv = await CV.findOne({ userId: req.params.userId });
  res.json(cv);
});

// A read-only CV for the public profile page: no auth, and only the fields a stranger may see.
// MODULE 3 / FEATURE 6: it also carries the aggregate Trust Score (trustScore/totalReviews).
const getPublicCV = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) throw new HttpError(400, "Invalid user id.");

  const cv = await CV.findOne({ userId })
    .select("personalInfo fullName education skills projects customSections template trustScore totalReviews")
    .lean();
  if (!cv) throw new HttpError(404, "CV not found.");

  res.json(cv);
});

// 23101106-CV Builder — SAVE. Validates ownership, the photo, and the template, then upserts
// ONE CV document per user (findOneAndUpdate with upsert:true keeps it a single record).
// The free tier can save the CV freely; only a premium template needs Student Pro.
const saveCV = asyncHandler(async (req, res) => {
  const { userId, personalInfo, education, skills, projects, customSections, template, summaryMeta } = req.body;

  if (!userId) throw new HttpError(400, "userId is required.");
  if (!mongoose.isValidObjectId(userId)) throw new HttpError(400, "Invalid user id.");
  if (String(req.user.userId) !== String(userId)) throw new HttpError(403, "You can only save your own CV.");

  if (personalInfo?.photo && !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(personalInfo.photo)) {
    throw new HttpError(400, "Profile photo must be a JPEG, PNG, or WebP image.");
  }
  if ((personalInfo?.photo?.length || 0) > 1400000) {
    throw new HttpError(413, "Profile photo must be smaller than 1 MB.");
  }

  // MODULE 1 / FEATURE 1 (freemium): premium templates are a paid feature.
  const requestedTemplate = typeof template === "string" && template.trim() ? template.trim() : DEFAULT_TEMPLATE;
  if (!findTemplate(requestedTemplate)) {
    throw new HttpError(422, "Choose one of the available CV templates.", [
      { field: "template", message: "Unknown CV template." },
    ]);
  }
  // Ownership is already validated, so a subscription lookup here is the first database read.
  const { subscription } = await subscriptionFor(userId);
  const isPro = Boolean(subscription?.active);
  if (!templateAccessible(requestedTemplate, isPro)) {
    throw new HttpError(402, "That CV template is part of Student Pro. Upgrade to save and export it.", [
      { field: "template", message: "student_pro_required", feature: "premium_templates" },
    ]);
  }

  const update = {
    personalInfo,
    education,
    skills,
    projects,
    customSections,
    template: requestedTemplate,
  };

  if (summaryMeta && typeof summaryMeta === "object") {
    update.summaryMeta = {
      source: summaryMeta.source === "ai" ? "ai" : "manual",
      generatedAt: summaryMeta.source === "ai" ? new Date() : undefined,
      provider: typeof summaryMeta.provider === "string" ? summaryMeta.provider.slice(0, 40) : "",
      targetRole: typeof summaryMeta.targetRole === "string" ? summaryMeta.targetRole.slice(0, 120) : "",
    };
  }

  const cv = await CV.findOneAndUpdate({ userId }, update, {
    new: true,
    upsert: true,
    runValidators: true,
    setDefaultsOnInsert: true,
  });

  res.json({ message: "CV saved successfully.", cv });
});

// GET /api/cv/templates - every template, flagged with `locked` for the caller's plan.
const getTemplates = asyncHandler(async (req, res) => {
  const isPro = Boolean(req.subscription?.active);
  res.json({
    templates: templatesForPlan(isPro),
    activeTemplate: req.query.template && findTemplate(String(req.query.template))
      ? String(req.query.template)
      : DEFAULT_TEMPLATE,
    plan: req.subscription?.plan || "free",
  });
});

// ---------------------------------------------------------------- Student Pro tier

// 23101106-CV Builder — "Check with AI" endpoint (POST /api/cv/grammar-check).
// It hands the student's text to grammarToneService which calls the EXTERNAL LanguageTool API.
// Nothing is saved here: the response only suggests, the student still has to press Accept.
// POST /api/cv/grammar-check - LanguageTool grammar check + automatic tone rewrite.
const checkGrammar = asyncHandler(async (req, res) => {
  const { text, language } = req.body || {};

  if (typeof text !== "string" || !text.trim()) {
    return res.json({
      matches: [],
      correctedText: "",
      changes: [],
      issues: [],
      tone: { label: "empty", score: 0, wordCount: 0, sentenceCount: 0, averageSentenceLength: 0 },
      languageToolAvailable: false,
    });
  }
  if (text.length > MAX_TEXT_LENGTH) {
    throw new HttpError(413, `Check ${MAX_TEXT_LENGTH} characters or fewer at a time.`);
  }

  const result = await rewriteText(text, {
    language: typeof language === "string" && language ? language : "en-US",
  });

  if (result.error) throw new HttpError(422, result.error);

  res.json({ ...result, plan: req.subscription?.plan || "pro" });
});

// POST /api/cv/summary - AI Profile Summary from the saved CV (or the unsaved draft in the body).
const generateSummary = asyncHandler(async (req, res) => {
  const { targetRole, tone, cv: draft } = req.body || {};

  if (tone && !TONES.includes(tone)) {
    throw new HttpError(422, "Choose one of the available tones.", [
      { field: "tone", message: `Use one of: ${TONES.join(", ")}.` },
    ]);
  }

  let sourceCv = draft && typeof draft === "object" && !Array.isArray(draft) ? draft : null;
  if (!sourceCv) {
    const stored = await CV.findOne({ userId: req.user.userId }).lean();
    sourceCv = stored || {};
  }

  const result = await generateProfileSummary({
    cv: sourceCv,
    targetRole: typeof targetRole === "string" ? targetRole : "",
    tone: tone || "professional",
  });

  res.json({
    summary: result.summary,
    highlights: result.highlights,
    keywords: result.keywords,
    provider: result.provider,
    tone: result.tone,
    targetRole: result.targetRole,
    fallback: Boolean(result.fallback),
    plan: req.subscription?.plan || "pro",
    usage: {
      limitPerDay: req.subscription?.limits?.aiSummariesPerDay || null,
    },
  });
});

// POST /api/cv/refine - "Refine with AI": the same Gemini model rewrites an existing text
// (professional summary, a project description, or a custom section).
const refineCvText = asyncHandler(async (req, res) => {
  const { field, text, context, tone } = req.body || {};

  if (typeof text !== "string" || !text.trim()) {
    throw new HttpError(422, "Add some text before refining it with AI.");
  }
  if (text.length > MAX_REFINE_LENGTH) {
    throw new HttpError(413, `Refine ${MAX_REFINE_LENGTH} characters or fewer at a time.`);
  }

  const result = await refineText({
    field: typeof field === "string" ? field : "summary",
    text,
    context: context && typeof context === "object" && !Array.isArray(context) ? context : {},
    tone: typeof tone === "string" ? tone : "professional",
  });

  res.json({
    originalText: text,
    refinedText: result.refinedText,
    changes: result.changes,
    notes: result.notes,
    provider: result.provider,
    tone: result.tone,
    fallback: Boolean(result.fallback),
    plan: req.subscription?.plan || "pro",
    usage: { limitPerDay: req.subscription?.limits?.aiSummariesPerDay || null },
  });
});

module.exports = {
  getPublicCV, getCV, saveCV, getTemplates, checkGrammar, generateSummary, refineCvText };
