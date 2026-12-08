# GigCampus - Module 2, Feature 3
## Employer Applicant Dashboard with Filters and Drag-and-Drop Hiring Stages

**Student ID:** 23201097
**Project:** GigCampus
**Module:** Module 2
**Feature:** Feature 3 - Employer applicant dashboard

## 1. Feature Overview

SME employers get one dashboard that lists every applicant to their gigs as a Kanban board with five
hiring stages: **Applied, Shortlisted, Interviewing, Hired, Rejected**. Employers can:

- filter applicants by **major**, **past ratings**, and **application date**;
- **drag and drop** a candidate card from one stage to another (or use the "Move to" dropdown on the card,
  which works with a keyboard or a touch screen);
- rate a candidate after hiring them, which builds the "past ratings" that other employers can filter by.

A stage change is saved through the existing status endpoint, so the student's own application board
(Module 2, Feature 1) shows the new stage on its next refresh. The ATS score, ATS details and
"Recalculate ATS" button from Module 2, Feature 2 are kept on every card.

## 2. Where the filter data comes from

| Filter | Source |
|---|---|
| Major | New optional `major` field on each CV education entry (CV Builder has a new "Major" input). For older CVs without it, the text after "in" in the degree is used, e.g. "BSc in Computer Science" gives "Computer Science". |
| Past rating | New `rating` (1-5) on an application. An employer can rate a candidate once the application is **Hired**. A candidate's past rating is the average of their ratings on *other* applications, shown as e.g. `4.5 (2)`. Other employers see only the average and count, never the comment or who gave it. |
| Application date | The application's `createdAt`. From/To are inclusive whole days. |

Filters combine (AND). A text search over name, email and gig title is also included.

## 3. Files

| File | Change |
|---|---|
| `server/models/CV.js` | Added `major` to the education sub-schema |
| `server/models/Application.js` | Added `rating { score, comment, ratedAt }` |
| `server/utils/applicantInsights.js` | New. Pure helpers: `majorFromEducation`, `pastRatingFor` |
| `server/controllers/applicationController.js` | `getEmployerApplications` now adds `major` and `pastRating` (two batched queries, no per-card lookups); new `rateApplication` |
| `server/routes/applicationRoutes.js` | New `PUT /api/applications/:id/rating` (employer only) |
| `client/src/features/applications/lib/applicantFilters.js` | New. Pure filter and grouping logic |
| `client/src/features/applications/EmployerApplications.jsx` | New. The dashboard (replaces the old table on `/employer/applications`) |
| `client/src/features/applications/employerApplications.css` | New. Styles, all prefixed `.ek-` |
| `client/src/features/gigs/EmployerApp.jsx` | Route now uses the new dashboard |
| `client/src/App.jsx` | Major input in the CV Builder education section |

The old `EmployerApplications` table in `Applications.jsx` is no longer routed to; it was left in place so
Feature 2's file is untouched.

## 4. API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/applications/employer` | Now also returns `major` and `pastRating: { average, count }` per application |
| PATCH | `/api/applications/:id/status` | Unchanged. Called on every drop |
| PUT | `/api/applications/:id/rating` | Body `{ "score": 1-5, "comment"?: string }`. Employer must own the gig and the application must be `Hired` |

Rating errors: `400` invalid id or score (must be a whole number 1-5), `404` not found or not your gig,
`409` application is not Hired yet.

## 5. How drag and drop works

1. A card has `draggable`; `dragstart` stores the application id in `dataTransfer`.
2. Each column handles `dragover` (calling `preventDefault`, which is what allows a drop) and highlights.
3. On `drop`, the card is moved in the UI **immediately**, then `PATCH /status` is sent.
4. If the request fails, the card jumps back to its previous column and the error is shown.
5. A card with a save in flight cannot be dragged again until it finishes.

## 6. Testing

- `server/tests/applicantFilters.test.js`: major, rating, date-range, combined filters and grouping.
- `server/tests/applicantInsights.test.js`: major fallback and past-rating averaging.
- `server/tests/applicationRoutes.test.js`: rating route auth and validation, rating model bounds.

Run `cd server && npm test`, then `cd client && npm run lint && npm run build`.

Manual check: sign in as an employer with applicants, drag a card between columns and refresh the page
(the stage should persist), apply each filter, mark someone Hired and rate them, then confirm that
candidate shows a past rating when they apply to another employer's gig.

## 7. Limitations

- Filtering happens in the browser over the loaded list (the endpoint has no pagination yet).
- The board loads on open and on Refresh; it does not poll, so a brand-new applicant appears after Refresh.
- Majors are compared case-insensitively but not semantically: "CSE" and "Computer Science" are separate options.
- Native HTML5 drag and drop does not work on most touch screens; the "Move to" dropdown covers that.
