// Gig.description is stored as readable plain text (Feature 4 shows it inside alert emails and search cards):
//
//   Job Overview
//   <paragraph>
//
//   Key Responsibilities
//   • item
//
// Plain text (no markdown symbols) so it still reads well wherever it is displayed.

const bullets = (items) => items.map((i) => `• ${i}`).join("\n");

export function composeDescription(s) {
  return [
    `Job Overview\n${s.jobOverview}`,
    `Key Responsibilities\n${bullets(s.keyResponsibilities)}`,
    `Required Qualifications\n${bullets(s.requiredQualifications)}`,
    `What You Will Gain\n${s.whatYouWillGain}`,
  ].join("\n\n");
}

export const linesToList = (text) =>
  text
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);

export const listToLines = (items) => items.join("\n");
