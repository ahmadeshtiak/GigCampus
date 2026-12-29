// 23101106-CV Builder — SERVER copy of the template list. It must stay in sync with
// client/src/features/cv/cvTemplates.js: the server copy is what rejects an unknown or
// locked template (saveCV) and what the /api/cv/templates endpoint returns.
// MODULE 1 / FEATURE 1 (freemium): CV template catalogue.
// `free` templates are available to every account; `premium` templates require Student Pro.
// The ids here MUST match client/src/features/cv/cvTemplates.js so the preview the student
// sees is exactly the template the server allows them to save and export.

const DEFAULT_TEMPLATE = "classic";

const CV_TEMPLATES = [
  {
    id: "classic",
    name: "Classic ATS",
    premium: false,
    description: "Single column, plain headings, maximum parser compatibility.",
  },
  {
    id: "modern",
    name: "Modern Accent",
    premium: true,
    description: "Colour band header with a clean two-tone layout for tech and design roles.",
  },
  {
    id: "executive",
    name: "Executive Serif",
    premium: true,
    description: "Centred serif header for consulting, finance and research applications.",
  },
  {
    id: "compact",
    name: "Compact One-Page",
    premium: true,
    description: "Tighter spacing so a full profile still fits on a single A4 page.",
  },
];

const findTemplate = (id) => CV_TEMPLATES.find((template) => template.id === id);

const templateAccessible = (id, isPro) => {
  const template = findTemplate(id);
  if (!template) return false;
  return !template.premium || Boolean(isPro);
};

// The template list a given plan may use (used by GET /api/cv/templates).
const templatesForPlan = (isPro) =>
  CV_TEMPLATES.map((template) => ({
    ...template,
    locked: template.premium && !isPro,
  }));

module.exports = {
  DEFAULT_TEMPLATE,
  CV_TEMPLATES,
  findTemplate,
  templateAccessible,
  templatesForPlan,
};
