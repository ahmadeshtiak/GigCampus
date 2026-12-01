# GigCampus - Module 1, Feature 3
## SME Gig Posting with the AI Job Description Enhancer

**Contributor:** Talha Umaer (23201097)
**Module:** Module 1 - **Feature:** Feature 3

## 1. Overview

SME employers create a micro-gig or internship in two steps. They enter the basic details and rough
requirements, then an external AI API (Gemini or OpenAI) turns the rough notes into a structured,
professional job description. The employer reviews, edits, accepts, and then explicitly publishes
(or saves a draft). Published gigs appear in Feature 4's student search and trigger its saved-search
email alerts. The UI follows the Figma design (Create a New Opportunity -> AI Job Description Enhancer).

## 2. Files

| File | Responsibility |
|---|---|
| server/controllers/gigPostingController.js | enhance, create/publish, employer list, edit, status changes |
| server/routes/gigRoutes.js | routes (Feature 3 routes added; Feature 4's `GET /` kept) |
| server/models/Gig.js | shared Gig model, extended with optional Feature 3 fields |
| server/constants/gigEnums.js | job types, work modes, experience levels, compensation, categories, statuses |
| server/services/aiEnhancer.js | AI provider calls (Gemini / OpenAI / mock), prompt, output validation |
| server/services/postPublication.js | calls Feature 4's `notifyMatchingStudents(gig)` after first publication |
| server/utils/gigValidation.js, gigRules.js | request validation (zod) and publish-completeness rules |
| server/middleware/requireEmployer.js, errorHandler.js | employer role check, error formatting |
| server/tests/*.test.js | 22 offline tests (`npm test` in `server/`) |
| client/src/features/gigs/* | Figma UI: employer shell, Create a Job + Enhancer flow, My Job Postings |

Small edits to existing files: `client/src/App.jsx` (employer routes), `client/src/Auth.jsx` and `Auth.css`
(account type selector so employers can register), `server/package.json` (zod, express-rate-limit).
`server/controllers/gigController.js` is **untouched**: its old `createGig` is no longer routed.

## 3. API (all require login; employer endpoints require `role: employer`)

| Method + endpoint | Purpose |
|---|---|
| POST /api/gigs/enhance-description | AI-improves the description. Saves nothing, sends no alerts. 10 calls/min/employer. |
| POST /api/gigs | `status: "open"` (default) publishes; `"draft"` saves privately. |
| GET /api/gigs/employer | The employer's own gigs (`?status=&page=&limit=`). |
| PATCH /api/gigs/:id | Edit fields. Never changes status, never sends alerts. |
| PATCH /api/gigs/:id/status | draft->open, open->paused/closed/filled, paused->open/closed, closed->open, filled->open/closed. |
| GET /api/gigs | (Feature 4) student search, unchanged. |

Errors: `{ message, errors: [{ field, message }] }` with HTTP 400/401/403/404/409/422/429/5xx.

## 4. Rules that protect Feature 4

* The AI only returns description text. It never changes skills, job type, work mode, experience level, stipend, deadline or employer.
* Alerts (`notifyMatchingStudents`) fire once, only when a gig first becomes `open`. Never for drafts, edits, pause/close/reopen. A notification failure never undoes the gig.
* `location` stays a plain string (e.g. "Dhaka, Bangladesh") because Feature 4 matches it as text.
* `stipend` stays a required number. Negotiable/Unpaid gigs store `0` with `compensationType` saying why, so minimum-stipend filters exclude them.
* Existing gigs stay valid: all new fields are optional and the original `open`/`closed` statuses are unchanged. Drafts/paused gigs are invisible to students (Feature 4 only searches `open`).
* `jobType`, `workMode`, `experienceLevel` are saved with the labels in `constants/gigEnums.js`. Feature 4 compares them exactly (case-insensitive), so saved searches should use the same labels (e.g. "Entry Level", not "Entry-level").

## 5. Environment

```env
AI_PROVIDER=gemini        # gemini | openai | mock (mock = development template, no key needed)
GEMINI_API_KEY=...        # or OPENAI_API_KEY=...
```
Other variables (MONGO_URI, JWT_SECRET, RESEND_API_KEY, EMAIL_FROM) are unchanged.

## 6. How to use

1. Register an account and choose **Employer (SME)**, then log in. Employers land on **My Job Postings**.
2. **Create a Job**: fill the form, write rough requirements, **Continue to AI Enhancer**.
3. Add required skills, optionally add instructions, **Regenerate** / **Edit** as needed, then **Accept Changes**.
4. **Publish gig** (visible to students, alerts sent) or **Save as draft**.

## 7. Limitations

* Dashboard, Applications and Company Profile pages are placeholders (other modules).
* There is no edit-gig screen yet (the `PATCH /api/gigs/:id` endpoint exists).
* Real AI quality depends on the provider/model configured; the `mock` provider is for development only.
