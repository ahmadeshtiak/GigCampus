const { z } = require("zod");
const E = require("../constants/gigEnums");

// Empty strings become undefined so optional fields can simply be left blank.
const optStr = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);

const strList = (maxItems, maxLen) =>
  z
    .array(z.string().trim().min(1).max(maxLen))
    .max(maxItems)
    .transform((list) => {
      const seen = new Set();
      return list.filter((s) => !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase())); // de-dupe, keep first casing
    });

// No zod defaults here: this schema is reused with .partial() for PATCH, and a default would
// silently overwrite existing values.
const gigFields = z.object({
  title: z.string().trim().min(3, "Job title must be at least 3 characters").max(120),
  companyName: optStr(120),
  description: z.string().trim().min(10, "Description is required").max(8000),
  shortDescription: optStr(300),
  coverImage: z.string()
    .max(550000)
    .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Use a JPEG, PNG, or WebP image.")
    .optional(),
  skills: strList(20, 40).optional(),
  category: z.enum(E.CATEGORIES).optional(),
  tags: strList(15, 40).optional(),
  jobType: z.enum(E.JOB_TYPES),
  workMode: z.enum(E.WORK_MODES),
  experienceLevel: z.enum(E.EXPERIENCE_LEVELS),
  compensationType: z.enum(E.COMPENSATION_TYPES).optional(),
  stipend: z.number().min(0).max(10_000_000).optional(),
  currency: z.string().trim().length(3).optional(),
  paymentPeriod: z.enum(E.PAYMENT_PERIODS).optional(),
  location: optStr(120), // plain string, e.g. "Dhaka, Bangladesh" (Feature 4 searches it as text)
  duration: optStr(60),
  vacancies: z.number().int().min(1).max(1000).optional(),
  applicationDeadline: z.coerce.date().optional(),
});

// Only these two statuses can be requested at creation time.
const createGigSchema = gigFields.extend({ status: z.enum(["draft", "open"]).default("open") });
const updateGigSchema = gigFields.partial(); // status is NOT editable here - use PATCH /:id/status
const statusSchema = z.object({ status: z.enum(E.GIG_STATUSES) });

const enhanceSchema = z.object({
  title: z.string().trim().min(2, "Add a job title first").max(120),
  companyName: optStr(120),
  jobType: z.enum(E.JOB_TYPES).optional(),
  workMode: z.enum(E.WORK_MODES).optional(),
  experienceLevel: z.enum(E.EXPERIENCE_LEVELS).optional(),
  category: z.enum(E.CATEGORIES).optional(),
  compensationType: z.enum(E.COMPENSATION_TYPES).optional(),
  duration: optStr(60),
  roleSummary: z.string().trim().min(10, "Describe the role in at least a sentence").max(3000),
  skills: strList(20, 40)
    .optional()
    .transform((v) => v || []),
  additionalInstructions: z.string().trim().max(500).optional().default(""),
});

module.exports = { createGigSchema, updateGigSchema, statusSchema, enhanceSchema };
