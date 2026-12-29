// 23101106-CV Builder — the template list the student picks from. To add a 5th template you add
// one object here AND the matching id in server/constants/cvTemplates.js (both must match).
// MODULE 1 / FEATURE 1 (freemium): CV template registry.
// Ids must match server/constants/cvTemplates.js - the server is the authority on which
// templates a plan may save and export, the client only mirrors it for the picker.
export const CV_TEMPLATES = [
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
    description: "Colour band header and two-tone headings for tech and design roles.",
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

export const DEFAULT_TEMPLATE = "classic";

export const findTemplate = (id) => CV_TEMPLATES.find((template) => template.id === id) || CV_TEMPLATES[0];

export const isTemplateLocked = (id, isPro) => {
  const template = findTemplate(id);
  return Boolean(template.premium) && !isPro;
};

// What the student should see in the preview: a locked template falls back to the free one
// instead of silently exporting a paid layout.
export const effectiveTemplate = (id, isPro) => (isTemplateLocked(id, isPro) ? DEFAULT_TEMPLATE : id || DEFAULT_TEMPLATE);

// MODULE 1 / FEATURE 1: Student Pro check, tolerant of a missing/older session payload.
export const isProUser = (user) => {
  const subscription = user?.subscription;
  if (!subscription) return false;
  if (subscription.plan !== "pro" || subscription.active === false) return false;
  const end = subscription.currentPeriodEnd ? new Date(subscription.currentPeriodEnd) : null;
  if (end && !Number.isNaN(end.getTime()) && end.getTime() <= Date.now()) return false;
  return true;
};
