// Single source of truth for Gig enum values (Integration Spec §2).
// Feature 4 should import these for filters and validation instead of redefining them.
// Mirror any change in client/src/features/gigs/lib/jobOptions.js.
// NOTE: jobType / workMode / experienceLevel are saved as plain strings on the Gig (as Feature 4 expects),
// and Feature 4's matcher compares them case-insensitively and EXACTLY - so everyone should use these labels.

const JOB_TYPES = [
  'Internship',
  'Part-time',
  'Full-time',
  'Freelance',
  'Contract',
  'Project-based / Micro-gig',
  'Temporary',
  'Apprenticeship',
  'Volunteer',
];

const WORK_MODES = ['Remote', 'On-site', 'Hybrid'];

const EXPERIENCE_LEVELS = [
  'No Experience Required',
  'Beginner',
  'Entry Level',
  'Intermediate',
  'Advanced',
  'Expert',
];

const COMPENSATION_TYPES = ['Fixed', 'Negotiable', 'Unpaid'];
const PAYMENT_PERIODS = ['Hourly', 'Daily', 'Weekly', 'Monthly', 'Per Project', 'One-time'];

const CATEGORIES = [
  'Web Development',
  'Mobile App Development',
  'Software Development',
  'UI/UX Design',
  'Graphic Design',
  'Data Entry',
  'Data Analysis',
  'Digital Marketing',
  'Content Writing',
  'Video Editing',
  'Other',
];

const GIG_STATUSES = ['draft', 'open', 'closed', 'paused', 'filled'];

// Allowed status changes via PATCH /api/gigs/:id/status
const STATUS_TRANSITIONS = {
  draft: ['open'],
  open: ['paused', 'closed', 'filled'],
  paused: ['open', 'closed'],
  closed: ['open'],
  filled: ['open', 'closed'],
};

module.exports = {
  JOB_TYPES,
  WORK_MODES,
  EXPERIENCE_LEVELS,
  COMPENSATION_TYPES,
  PAYMENT_PERIODS,
  CATEGORIES,
  GIG_STATUSES,
  STATUS_TRANSITIONS,
};
