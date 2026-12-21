# GigCampus — Module 1, Feature 1
## Dynamic CV Builder with a Freemium Business Model

**Contributor:** Eshtiak Ahmad Badhon (23101106)
**Module:** Module 1 — **Feature:** Feature 1 (M1.1)

## 1. Overview

Students build a CV from a structured form (education, skills, projects, custom sections, optional
photo) and export it as a PDF. The feature is sold as **freemium**:

| Capability | Free tier (acquisition) | Student Pro (monetisation) |
|---|---|---|
| CV form builder | ✅ unlimited | ✅ unlimited |
| PDF export | ✅ 1 basic template (`classic`) | ✅ all 4 templates |
| AI Profile Summary (Gemini) | ❌ | ✅ 20 / day |
| LanguageTool grammar & tone check ("Check with AI") | ❌ | ✅ 100 / day |
| AI rewrite of summary / projects / sections ("Refine with AI") | ❌ | ✅ 60 / day |
| Premium CV templates (`modern`, `executive`, `compact`) | ❌ (shown locked) | ✅ |

Every paid button is visible to free users but locked, so the upgrade path is discoverable. The
server — not the browser — decides what a plan may use.

## 2. Where the paid features live

| Button | Service | What it does |
|---|---|---|
| **Generate with AI** | `services/profileSummaryService.js` → Gemini (`AI_PROVIDER`, `GEMINI_MODEL`) | Writes a 3–4 sentence professional summary from the facts already in the CV. Returns `summary`, `highlights`, `keywords`. Nothing is saved until the student accepts it. |
| **Check with AI** | `services/grammarToneService.js` → LanguageTool API | Spelling/grammar/punctuation matches **plus** a local tone report (filler words, buzzwords, passive voice, long sentences, score/100). Returns a fully corrected version and the list of changes. |
| **Refine with AI** | `services/aiRewriteService.js` → Gemini | Rewrites an existing summary, project description or custom section into stronger CV phrasing. Returns `refinedText`, a before/after `changes` list and one `notes` tip. |
| Premium templates | `constants/cvTemplates.js` + `.cv-preview.template-*` | Enforced when saving the CV, not only in the picker. |

**Check with AI vs. Refine with AI:** *Check* finds mistakes and suggests safe fixes
(LanguageTool); *Refine* rewrites the sentence with the model. Both are suggestions — the student
must press **Use this version / Apply all suggested fixes** before anything changes.

Both AI services reuse the AI provider/key that Feature 3 (AI Job Description Enhancer) already
uses, so one `GEMINI_API_KEY` covers both features. If the provider is down, the endpoint returns
an honest 5xx error; only in development (`NODE_ENV !== "production"`) does it fall back to a
deterministic offline writer so the UI can be built without a key.

## 3. Files

| File | Responsibility |
|---|---|
| `server/constants/billing.js` | Plan catalogue (`free`, `pro`), prices (৳299/month, ৳2,499/year), feature names, daily quotas |
| `server/constants/cvTemplates.js` | Template catalogue + `premium` flag, `templateAccessible`, `templatesForPlan` |
| `server/utils/subscription.js` | `planState`, `isPro`, `assertFeature`, `activatePro`, `cancelPro` (expiry-aware) |
| `server/middleware/requirePro.js` | `loadSubscription`, `requirePro(feature)`, `subscriptionFor` |
| `server/controllers/subscriptionController.js` | status, public plan catalogue, upgrade (simulated checkout), cancel |
| `server/controllers/cvController.js` | CV CRUD + template gate, AI summary, grammar/tone check, AI refine |
| `server/services/profileSummaryService.js` | Gemini profile-summary prompt, JSON validation, offline writer |
| `server/services/grammarToneService.js` | LanguageTool client, safe auto-fix, tone analysis, obscurity-safe rewrite |
| `server/services/aiRewriteService.js` | "Refine with AI" prompt + validation + offline writer |
| `server/services/aiProvider.js` | Gemini/OpenAI transport shared by the Student Pro AI features |
| `server/tests/freemiumCv.test.js` | 26 offline tests (gates, plans, tone, AI transport) |
| `client/src/features/cv/CVBuilder.jsx` | Editor, template picker, AI toolbars, save/export |
| `client/src/features/cv/CvPreview.jsx` | Printable CV (one markup, four skins) |
| `client/src/features/cv/AiWritingPanel.jsx` | Result panel for Check / Refine / Generate |
| `client/src/features/cv/cvTemplates.js` | Client mirror of the template ids + plan helper |
| `client/src/features/cv/cv-pro.css` | Template skins, locked controls, AI panel, print rules |
| `client/src/features/billing/Subscription.jsx`, `subscription.css` | `/upgrade` plan page (compare, upgrade, cancel) |

Moved: the CV Builder UI used to be inline in `client/src/App.jsx`. It now lives in
`client/src/features/cv/`, and `App.jsx` only routes to it (`/cv-builder`, `/upgrade`) and adds the
**Student Pro** sidebar entry with a `PRO` tag.

## 4. API

All routes require a JWT. `402 Payment Required` means "this is a Student Pro feature" and the body
carries `errors: [{ field, message: "student_pro_required", feature }]`.

| Method + endpoint | Plan | Purpose |
|---|---|---|
| `GET /api/cv/:userId` | free | Load your own CV |
| `POST /api/cv` | free | Save the CV. A premium `template` returns **402** for free accounts. |
| `GET /api/cv/templates` | free | All templates with `locked` set for the caller's plan |
| `POST /api/cv/grammar-check` | **pro** | `{ text }` → `matches`, `correctedText`, `changes`, `tone`, `issues`, `languageToolAvailable` |
| `POST /api/cv/refine` | **pro** | `{ field, text, context, tone }` → `refinedText`, `changes`, `notes`, `provider` |
| `POST /api/cv/summary` | **pro** | `{ targetRole, tone, cv? }` → `summary`, `highlights`, `keywords`, `provider` |
| `GET /api/subscription` | any | Caller's plan + limits + plan catalogue |
| `GET /api/subscription/plans` | public | Pricing table |
| `POST /api/subscription/upgrade` | any | `{ billingCycle: "monthly" \| "annual" }` → activates Student Pro |
| `POST /api/subscription/cancel` | any | Drops back to the free tier (409 if not active) |

`tone` accepts `professional`, `confident`, `concise`, `friendly`. `field` accepts `summary`,
`project_description`, `custom_section`, `other`.

Quotas (per account, rolling 24 h, `express-rate-limit`): AI summaries 20, refines 60, checks 100.
The previously open `POST /api/cv/grammar-check` (no auth) is now authenticated, so anonymous
traffic can no longer burn the LanguageTool quota.

## 5. Data model

`User.subscription`: `plan` (`free`/`pro`), `status` (`none`/`active`/`cancelled`/`expired`),
`billingCycle`, `startedAt`, `currentPeriodEnd`, `cancelledAt`, `lastPaymentReference`,
`history[]` (last 20 events).

`CV`: `template` (one of the four ids, default `classic`) and `summaryMeta`
(`source`, `generatedAt`, `provider`, `targetRole`).

A `pro` plan only counts while `status === "active"` **and** `currentPeriodEnd` is in the future, so
an expired subscription silently returns to the free tier instead of leaving premium tools open. A
saved premium template stays in the document; the client then previews/export the free template and
explains why.

## 6. Environment

```env
# Reuses the Feature 3 AI provider/key
AI_PROVIDER=gemini          # gemini | openai | mock
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-2.5-flash

LANGUAGETOOL_URL=https://api.languagetool.org/v2/check
LANGUAGETOOL_TIMEOUT_MS=15000

AI_SUMMARY_DAILY_LIMIT=20
AI_REFINE_DAILY_LIMIT=60
GRAMMAR_DAILY_LIMIT=100
```

No other variable changes: `MONGO_URI`, `JWT_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM` stay as before.

## 7. How to use

1. Log in as a student and open **CV Builder**. Fill the form — this is free, including
   **Download PDF** with the Classic ATS template.
2. Click any locked AI button or a `PRO` template: the app explains that it is a Student Pro
   feature and points to **Student Pro** in the sidebar.
3. On `/upgrade` choose Monthly or Annual and press **Upgrade to Student Pro** (demo checkout, no
   card is charged).
4. Back in the CV Builder: **Generate with AI** (summary), **Check with AI** (grammar + tone) and
   **Refine with AI** (summary / each project / each section) are now active, and all four
   templates unlock.
5. Accept a suggestion, press **Save**, then **Download PDF** — the export uses the selected
   template.

## 8. Billing note & limitations

* The checkout is **simulated** (`simulated_checkout`): GigCampus does not process or hold funds,
  consistent with the payments module. A real gateway only has to replace `simulateCheckout` in
  `subscriptionController.js` with a create-session call plus a webhook that writes the same
  subscription fields.
* Cancelling is immediate (the plan drops to free at once); there is no prorated refund flow.
* AI output always needs a human check — the UI labels AI-drafted text and the prompt forbids
  inventing facts, but the student must confirm every claim.
* Tone analysis is rule-based (deterministic), not a model, so it works when LanguageTool or the AI
  provider is unavailable.
* `mock` is a development-only AI provider; in production a missing key returns 503 instead of a
  generated summary.
