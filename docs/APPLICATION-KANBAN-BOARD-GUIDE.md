# GigCampus Application Kanban Board

## A beginner-to-developer implementation guide

This guide explains how the application tracking feature works from the
student's first visit to a gig, through a submitted application, to an employer
updating its status. It covers the browser UI, the Express API, authentication,
MongoDB records, status rules, refresh behavior, the related employer ATS
workflow, and the tests.

The guide describes the code currently in the repository. The application
record also contains ATS matching data added by Module 2, Feature 2; that
integration is described where it intersects with application creation and
employer review.

---

## 1. What the feature does

GigCampus lets a signed-in student:

1. Browse open gigs.
2. Apply to a gig.
3. Keep a single application record for that student and gig.
4. See all of their applications arranged into five status columns:
   - **Applied**
   - **Shortlisted**
   - **Interviewing**
   - **Hired**
   - **Rejected**
5. Search their applications by gig title, company, or employer name.
6. See counts for each status and refresh the board.
7. Receive status changes made by the employer on the next refresh.

An employer can review applications for gigs the employer owns and set each
application to any of the five statuses. The same application data is also used
by the ATS feature to show CV-to-gig match results to an employer.

### What “real-time” means in this implementation

The student board fetches its data:

- When the board first opens.
- When the user presses **Refresh**.
- Every 30 seconds while the board is mounted.
- When the page becomes visible again after being in the background.

This is **polling**, not WebSockets or server-sent events. A status change is
persisted immediately by the API, but an already-open student board learns
about it on its next poll, focus refresh, or manual refresh. The implementation
does not push a status change into the browser at the exact instant it is
saved.

---

## 2. Repository map

The feature spans a React frontend, an Express API, and MongoDB models.

| File | What it is responsible for |
|---|---|
| `client/src/features/applications/Applications.jsx` | Student application board, student gig search/apply screen, and employer application review screen. |
| `client/src/features/applications/applications.css` | Board columns, status cards, responsive rules, search controls, employer status selector, and gig-list styling. |
| `client/src/App.jsx` | Adds the student navigation, dashboard shortcuts, `/applications` and `/gigs` routes, and the signed-out/login/register routes. |
| `client/src/features/gigs/EmployerApp.jsx` | Adds the employer's Applications destination at `/employer/applications`. |
| `client/src/services/api.js` | Axios client used by the React feature; attaches the signed-in JWT to API requests. |
| `server/models/Application.js` | Mongoose schema for an application, its five statuses, uniqueness indexes, and ATS evaluation fields. |
| `server/controllers/applicationController.js` | Reads and creates applications, scopes employer access, updates status, and coordinates ATS matching. |
| `server/routes/applicationRoutes.js` | Defines authenticated application API paths and applies student/employer role checks. |
| `server/middleware/authMiddleware.js` | Verifies the bearer token and attaches the decoded account to `req.user`. |
| `server/middleware/requireStudent.js` | Allows only student accounts through student application actions. |
| `server/middleware/requireEmployer.js` | Allows only employer accounts through employer application actions. |
| `server/middleware/errorHandler.js` | Converts known application/API errors to HTTP JSON responses. |
| `server/utils/asyncHandler.js` | Forwards rejected async controller promises to Express error handling. |
| `server/models/Gig.js` | Stores the gig being applied to, including the owning employer and whether the gig is open. |
| `server/models/CV.js` | Stores the student's CV fields used by ATS matching. |
| `server/services/atsMatchingService.js` | Calculates an ATS match using OpenRouter when configured, with a local fallback. |
| `server/server.js` | Mounts the application API at `/api/applications`. |
| `server/tests/applicationRoutes.test.js` | Tests authentication, role protection, request validation, status enum rules, and the unique student/gig index. |

Other related files:

- `server/controllers/gigController.js` supplies `GET /api/gigs`, which the
  student gig explorer uses.
- `client/src/features/gigs/gigs.css` contains shared employer dashboard styles,
  including the table layout used by employer applications.
- `server/controllers/cvController.js` and `server/routes/cvRoutes.js` support
  the CV Builder that supplies the ATS profile.

---

## 3. Basic code concepts used here

### Frontend

- **React component:** A function that returns part of the interface. In this
  feature, `ApplicationBoard`, `ExploreGigs`, and `EmployerApplications` are
  components.
- **State:** Values held by React, such as the currently loaded applications,
  loading indicator, search input, and error message. `useState` stores them.
- **Effect:** `useEffect` performs work connected to the component's lifetime,
  such as loading data on entry or setting up a polling timer.
- **API client:** Axios is used to make HTTP requests. The shared `api` client
  adds the authentication header before sending a request.
- **Route:** A URL path such as `/applications` that React Router maps to a
  component.

### Backend

- **Route:** Maps an HTTP method and URL to middleware and a controller.
- **Middleware:** A function that runs before the controller. Authentication
  and role-check middleware protect the application data.
- **Controller:** Reads the request, performs database work, and sends a
  response.
- **Mongoose model:** Describes how MongoDB application documents are shaped,
  validated, and indexed.
- **Populate:** Mongoose's way of replacing a stored reference ID with selected
  fields from the referenced document, such as the gig title.
- **JWT:** A signed token that identifies the authenticated account and its
  role. The API reads the account ID from the token; the browser does not choose
  the `studentId` for a new application.

---

## 4. Application record and status model

### The `Application` document

`server/models/Application.js` defines each persisted application. At minimum,
it contains:

| Field | Type | Meaning |
|---|---|---|
| `studentId` | MongoDB ObjectId referencing `User` | The student who applied. |
| `gigId` | MongoDB ObjectId referencing `Gig` | The gig receiving the application. |
| `status` | String enum | The current position on the student's Kanban board. Defaults to `Applied`. |
| `createdAt` | Date (Mongoose timestamp) | When the application was created. |
| `updatedAt` | Date (Mongoose timestamp) | When the record was last saved, including a status change. |

The schema also stores ATS data used in employer review:

| Field | Meaning |
|---|---|
| `matchScore` | A score from 0 to 100, or `null` if no evaluation is available. |
| `matchExplanation` | A brief explanation of the evaluation. |
| `matchedSkills` | Skills identified as matching the gig requirements. |
| `missingSkills` | Required skills that were not identified in the CV. |
| `matchEvaluatedAt` | When the current evaluation was produced, or `null` if none exists. |

The ATS score is separate from application status. A score of 85 does not move
an application to `Shortlisted` or any other status; an employer must set the
status separately.

### Status values

`APPLICATION_STATUSES` in the application model is the backend's allowed list:

```text
Applied
Shortlisted
Interviewing
Hired
Rejected
```

The frontend's `STATUSES` array in `Applications.jsx` uses the same values. The
frontend array creates the board columns and employer dropdown options. The
backend array validates saved Mongoose documents and checks status update
requests. Keep both lists synchronized if a status is intentionally changed.

### Indexes and duplicate prevention

The schema defines these indexes:

1. `{ studentId: 1, gigId: 1 }` with `unique: true`: a student has at most one
   application record for the same gig.
2. `{ gigId: 1, createdAt: -1 }`: helps retrieve applications for a gig in
   time order.
3. `{ gigId: 1, matchScore: -1 }`: supports ATS ranking for a gig.

The controller also recognizes MongoDB duplicate-key error code `11000` and
returns HTTP `409 Conflict` with “You have already applied to this gig.” The
database uniqueness index is the final protection when two apply requests
arrive at nearly the same time. In production, make sure the MongoDB indexes
declared by the model are built and maintained.

---

## 5. End-to-end flow

### Flow A: Sign in and open the student board

1. The user signs in through `client/src/Auth.jsx`.
2. The authentication API returns a JWT and account object.
3. The frontend stores the JWT under `token` and account under `user` in
   `localStorage`.
4. `App` in `client/src/App.jsx` restores the account from local storage when
   the app starts. A stored token is required for a session.
5. `DashboardLayout` registers `/applications` and renders `ApplicationBoard`.
6. The board requests `GET /api/applications`.
7. `api.js` reads the token from local storage and sends
   `Authorization: Bearer <token>`.
8. `authMiddleware` verifies the token and assigns its decoded payload to
   `req.user`.
9. `requireStudent` verifies the token's role is `student`.
10. `getStudentApplications` queries by `req.user.userId`, populates display
    fields from the gig and its employer, and returns the records.
11. React stores the returned array in state. It creates a column for each
    allowed status and puts each application card in the column matching its
    `status`.

The account ID used by `getStudentApplications` comes from the verified token.
This is why a student cannot ask the API to list another student's applications
by changing a query parameter.

### Flow B: Browse a gig and apply

1. The student opens `/gigs`, which renders `ExploreGigs`.
2. On entry, `ExploreGigs` makes two requests in parallel:
   - `GET /api/gigs` for currently available gigs.
   - `GET /api/applications` for the student's existing applications.
3. The existing application records are converted into an `appliedIds` set.
   This disables the **Apply now** button for gigs already applied to.
4. Clicking **Apply now** invokes `apply(gigId)`, which sends
   `POST /api/applications` with `{ "gigId": "..." }`.
5. The backend validates the gig ID and looks up a gig with `status: "open"`.
   A closed, missing, or otherwise unavailable gig cannot be applied to.
6. The backend obtains the student identity from `req.user.userId`; it does not
   trust a student ID sent in the request body.
7. The controller checks the student's CV and calculates ATS matching data
   when possible. Details are in [Section 9](#9-ats-integration-for-employers).
8. The controller creates an `Application` with the student, gig, default
   status, timestamps, and any ATS result.
9. A successful response has HTTP `201 Created`. The frontend adds the gig ID
   to `appliedIds`, so the button changes to **Applied** without reloading the
   page.
10. The next board load returns the newly persisted application in the
    `Applied` column.

If the database detects a duplicate, the API returns `409` and the frontend
shows the backend's message. Other API errors are displayed in the alert area.

### Flow C: Employer updates a status

1. An employer opens `/employer/applications`. `EmployerApp` renders
   `EmployerApplications` inside the employer dashboard.
2. The screen requests `GET /api/applications/employer`.
3. The API requires authentication and the `employer` role.
4. The controller first finds gig IDs owned by the authenticated employer.
   It queries applications only for those gig IDs; the client cannot select
   another employer's gig by changing an ID in the browser.
5. The employer chooses a value in the status dropdown. The component sends
   `PATCH /api/applications/:id/status` with `{ "status": "Interviewing" }`
   (or another allowed value).
6. The server validates the application ID and status, loads the application,
   then verifies that its gig belongs to the authenticated employer.
7. If authorized, the controller saves the new `status`. Mongoose's timestamp
   behavior updates `updatedAt`.
8. The API responds with the updated application. The employer UI replaces that
   application in local React state.
9. When the student's board polls, regains focus, or is manually refreshed, it
   receives the new status and renders the card in the corresponding column.

The status control allows an employer to choose any of the five statuses. This
feature does not enforce a one-way transition graph; for example, an employer
can change an application from `Interviewing` back to `Applied`. There is no
application status history or notification email in this flow.

---

## 6. Frontend walkthrough

### `ApplicationBoard`

The student board is the `ApplicationBoard` export in
`client/src/features/applications/Applications.jsx`.

#### State

- `applications`: the last array returned by `GET /applications`.
- `loading`: first-load indicator.
- `refreshing`: indicates a background/manual refresh is active.
- `error`: request error text displayed to the student.
- `search`: search box contents.
- `lastUpdated`: local time the latest successful response was received.

#### Loading and refresh lifecycle

The component's first `useEffect` performs an initial request. It also:

- Starts an interval with `window.setInterval` at 30,000 milliseconds.
- Adds a `visibilitychange` listener that refreshes when the document becomes
  visible.
- Clears the interval and event listener when the component unmounts.
- Uses an `active` flag so the initial request does not update state after
  unmount.

The refresh button and retry button call `loadApplications(true)`. The refresh
helper sets `refreshing`, makes a new request, updates `applications` and
`lastUpdated` on success, reports an error on failure, and clears the loading
flags in `finally`.

#### Search, counts, and columns

- `filteredApplications` checks a trimmed, lowercased search string against the
  populated gig title, company name, and employer name.
- `counts` is calculated from the full `applications` state, not the filtered
  result. The summary therefore shows total status counts even while searching.
- The board maps over `STATUSES`, filters matching applications into each
  column, and renders an empty-column message where necessary.
- Applications whose gig no longer populates show a fallback title and
  company. The frontend does not discard the application record just because a
  gig cannot be populated.
- The empty-board state links to `/gigs`. Loading failures are shown as errors
  and do not masquerade as an empty successful result.

The board is read-only: it does not include drag-and-drop or a student-facing
status dropdown. Employers set the status; students track it.

### `ExploreGigs`

The student gig explorer is in the same `Applications.jsx` module.

- Fetches gigs and the current student's applications concurrently.
- Uses the current application IDs to identify gigs already applied to.
- Prevents a second application in the UI for a known applied gig.
- Sends `POST /applications` when the user applies.
- Updates the button immediately after a successful creation.
- Shows backend errors and offers a retry for the list request.
- Links to `/applications` so the student can follow progress.

The server remains authoritative: a gig can close after it was loaded, and the
POST handler re-checks that the gig is still open. A UI-disabled button is not
a substitute for backend validation.

### `EmployerApplications`

The employer screen also lives in `Applications.jsx`.

- Loads all applications for gigs owned by the logged-in employer.
- Shows a table with candidate, gig, ATS match, application date, and status.
- Allows the employer to change status with a `<select>`.
- Shows API failures and provides a retry action.
- Offers ATS sorting (highest-to-lowest or lowest-to-highest).
- Places unevaluated applications last in either sort direction.
- Provides a **Recalculate ATS** action that requests a fresh evaluation using
  the applicant's current CV.
- Renders match score, match category, matched skills, missing skills,
  explanation, and evaluation date when available.

The employer route is defined in `client/src/features/gigs/EmployerApp.jsx` at
the relative path `applications`. The `EmployerApp` component blocks non-
employers before rendering its employer routes.

### Styling and responsive behavior

`client/src/features/applications/applications.css` contains:

- Five distinct status color tokens (`status-applied`,
  `status-shortlisted`, `status-interviewing`, `status-hired`, and
  `status-rejected`).
- The five-column board, card headers, card metadata, counts, and empty states.
- The gig explorer and employer status select.
- A horizontally scrollable board on narrower screens. The board retains
  readable column widths rather than squeezing all five columns into a narrow
  viewport.
- Reduced-motion handling for the refresh spinner.

The student dashboard also links to the board from its sidebar and overview
cards in `client/src/App.jsx`.

---

## 7. Backend walkthrough and API contract

The server registers the router in `server/server.js`:

```text
app.use("/api/applications", applicationRoutes)
```

Within the router, the paths below are relative to `/api/applications`.

### Authentication and roles

`router.use(authMiddleware)` runs for every application endpoint. The token must
be in the `Authorization` header as `Bearer <JWT>`.

- Missing token: `401 Authentication required. Please log in.`
- Invalid/expired token: `401 Invalid or expired authentication token.`
- Valid user with the wrong role: `403`.

`requireStudent` protects student list and create endpoints. `requireEmployer`
protects employer list, status update, and ATS recalculation endpoints.

### Routes

| Method and URL | Role | Purpose |
|---|---|---|
| `GET /api/applications` | Student | List only the authenticated student's applications. |
| `POST /api/applications` | Student | Apply to an open gig. Request body: `{ "gigId": "<ObjectId>" }`. |
| `GET /api/applications/employer` | Employer | List applications for gigs owned by the authenticated employer. |
| `PATCH /api/applications/:id/status` | Employer | Update the status of an application on a gig owned by the employer. Body: `{ "status": "<one allowed status>" }`. |
| `POST /api/applications/:id/recalculate-match` | Employer | Recalculate the ATS evaluation for an application using the latest CV. |

The fixed `/employer` route is declared before the parameterized recalculation
path. It is also role-protected explicitly. The `/:id/status` route does not
conflict with the other endpoints because its complete path has the extra
`/status` segment.

### `GET /api/applications`

Controller: `getStudentApplications`.

1. Filters with `{ studentId: req.user.userId }`.
2. Populates selected gig fields: `title`, `companyName`, `location`,
   `jobType`, `workMode`, and `employerId`.
3. Populates the employer's `name`.
4. Sorts by `updatedAt` descending.
5. Uses `.lean()` to return plain objects for JSON serialization.

Response shape:

```json
{
  "applications": [
    {
      "_id": "application-id",
      "studentId": "student-id",
      "gigId": {
        "_id": "gig-id",
        "title": "Frontend Developer Intern",
        "companyName": "Example Studio",
        "employerId": {
          "_id": "employer-id",
          "name": "Example Employer"
        }
      },
      "status": "Interviewing",
      "createdAt": "2026-01-01T10:00:00.000Z",
      "updatedAt": "2026-01-03T10:00:00.000Z"
    }
  ]
}
```

The example omits ATS fields for readability. Real documents can include the
matching fields described above.

### `POST /api/applications`

Controller: `createApplication`.

Input validation and behavior:

- `gigId` must be a valid MongoDB ObjectId; otherwise returns `400`.
- A gig must exist with `status: "open"`; otherwise returns `404`.
- Student identity comes from the token, not request data.
- The application status starts as `Applied` by the schema default.
- ATS data is evaluated and stored when the CV/matching path can produce it.
- A unique-index conflict returns `409`.
- Successful creation returns `201` and `{ "application": ... }`.

### `GET /api/applications/employer`

Controller: `getEmployerApplications`.

1. Queries `Gig.distinct("_id", { employerId: req.user.userId })`.
2. Queries applications whose `gigId` is in the employer's gig ID list.
3. Populates gig display fields and the applicant's `name` and `email`.
4. Sorts at the database layer by `matchScore` descending, then `updatedAt`
   descending.
5. Returns `{ "applications": [...] }`.

The employer component applies its own in-memory score sort as the user changes
sort direction. An unevaluated score is treated as lower priority and placed
after evaluated applicants.

### `PATCH /api/applications/:id/status`

Controller: `updateApplicationStatus`.

- Invalid application ObjectId: `400`.
- Missing/invalid status: `400`.
- Missing application: `404`.
- Application not associated with a gig owned by this employer: `404`.
- On success: saves the value, updates the Mongoose `updatedAt`, populates gig
  display fields, and returns `{ "application": ... }`.

The ownership failure uses the same not-found response to avoid confirming
whether another employer's application exists.

### `POST /api/applications/:id/recalculate-match`

Controller: `recalculateApplicationMatch`.

- Validates the application ID.
- Finds the application.
- Verifies the authenticated employer owns its gig.
- Loads the applicant's latest CV.
- Calls `calculateMatch`.
- Updates only the ATS fields and evaluation timestamp; it does not change
  application status.
- Returns the updated, populated application.

The status endpoint and recalculation endpoint both verify the employer/gig
relationship. Being an employer alone does not grant access to applications
owned by another employer.

### Error handling

Application controllers use `asyncHandler` so rejected promises are passed to
Express. The application router registers `errorHandler` after its routes.
Known `HttpError` instances include a status and user-facing message. The error
handler returns those messages and statuses. Unexpected failures are logged
and return a generic server error response rather than pretending the request
succeeded.

The frontend's `getErrorMessage` prefers `error.response.data.message`, then
the JavaScript error message, then a generic retry message.

---

## 8. Authentication and account boundaries

### Where the account ID comes from

`server/middleware/authMiddleware.js` verifies a JWT using
`process.env.JWT_SECRET`. The login/register service creates the token with
account information, including `userId` and `role`. The middleware sets the
decoded payload on `req.user`.

`client/src/services/api.js` is configured with a base URL:

```text
VITE_API_URL, if configured; otherwise http://localhost:5000/api
```

Its Axios request interceptor reads `localStorage.token` and adds the bearer
header. Application request code should use this shared client rather than
manually setting the token on each request.

### Why the backend must repeat UI checks

The browser can be modified by a user, so disabling a button or hiding a route
is only a user-experience measure. The server independently verifies:

- The JWT is valid.
- The role is correct.
- A student applies as the identity in the JWT.
- A gig is currently open at the moment of applying.
- An employer owns the gig associated with an application before reading or
  updating it.

These are authorization and data-integrity checks; they are not optional
frontend conventions.

---

## 9. ATS integration for employers

The ATS was added as a related Module 2 feature on top of the same application
model. It does not replace the status board or define application stages.

### At initial application time

`createApplication` looks up the student's CV in `server/models/CV.js` using
the authenticated student ID. It prepares a matching profile from:

- CV skills.
- Education records.
- Projects.
- Personal summary.

It prepares gig requirements from:

- Gig title and description.
- Required skills and tags.
- Experience level and job type.

It calls `calculateMatch` from `server/services/atsMatchingService.js`.

If no CV exists, the controller stores a score of `0`, explains that the CV is
missing, and lists the gig's required skills as missing. If the matching call
throws unexpectedly, the controller logs the error and stores a `null` score
with a temporary-unavailable explanation.

### OpenRouter and fallback calculation

The service sends the profile and job requirements to OpenRouter when
`OPENROUTER_API_KEY` is configured. It asks for a JSON result with:

- `matchScore` (integer from 0 through 100).
- `matchExplanation`.
- `matchedSkills`.
- `missingSkills`.

The service validates the result before returning it. Missing configuration,
HTTP/API failure, invalid JSON, empty model response, or invalid result causes
the service to use local fallback skill matching. The fallback normalizes
skill strings to lowercase alphanumeric text and compares exact normalized
strings. It computes the score as matching required skills divided by the
number of required skills. This fallback does not perform semantic matching
of projects or education.

The AI result is an aid for employer review, not an automatic status decision:
it does not shortlist, reject, or hire applicants.

### Recalculate

The employer can request a new match through the **Recalculate ATS** button.
This is useful after a student updates their CV. The backend re-reads the
latest CV and current gig details, recalculates, and updates the ATS fields on
the existing application.

---

## 10. Request/response examples

### Student applies

```http
POST /api/applications
Authorization: Bearer <student-jwt>
Content-Type: application/json

{
  "gigId": "65a000000000000000000001"
}
```

Possible responses:

- `201`: application created.
- `400`: malformed gig ID.
- `401`: missing/invalid token.
- `403`: account is not a student.
- `404`: gig is not open or does not exist.
- `409`: student already applied.
- `500`: unexpected server/database failure.

### Employer updates status

```http
PATCH /api/applications/65a000000000000000000099/status
Authorization: Bearer <employer-jwt>
Content-Type: application/json

{
  "status": "Shortlisted"
}
```

Valid status values are case-sensitive and must match exactly:
`Applied`, `Shortlisted`, `Interviewing`, `Hired`, `Rejected`.

---

## 11. How to run and test locally

Run commands from the repository root.

### Prerequisites

- Node.js and npm.
- MongoDB connection configuration for the backend.
- A valid `JWT_SECRET` for local server startup.
- An OpenRouter API key is optional. ATS matching has a local skill fallback
  when the key is not available.

Check `server/.env.example` for the backend variables. Never commit actual
credentials. The client can set `VITE_API_URL` if the API is not at the default
`http://localhost:5000/api`.

### Start the backend

```bash
cd server
npm install
npm run dev
```

The server listens on `PORT` or `5000` by default, connects through
`server/config/db.js`, and exposes the application endpoints under
`/api/applications`.

### Start the frontend

In another terminal:

```bash
cd client
npm install
npm run dev
```

Open the Vite URL (usually `http://localhost:5173`). Register as a student,
create or use an open gig posted by an employer, apply, then sign in as the
owning employer to change the status. Return to the student account to see the
status after refresh/polling.

### Run the tests and build

```bash
cd server
npm test
```

```bash
cd client
npm run lint
npm run build
```

`server/tests/applicationRoutes.test.js` is an HTTP-level test and does not
need a live MongoDB for its authentication, role, malformed-ID, invalid-status,
model-enum, and unique-index checks. The complete server suite also runs the
other feature tests.

---

## 12. Test coverage and what to add for future changes

Current application tests verify:

- Every application route rejects missing authentication.
- A student cannot access the employer list.
- An employer cannot access the student list or create a student application.
- Student POST with a missing gig ID returns a validation error.
- Status updates reject malformed application IDs.
- Status updates reject unknown and missing status values.
- The Mongoose status enum accepts a valid board status and rejects an unknown
  one.
- The schema declares a unique index on the `(studentId, gigId)` pair.

When modifying behavior, consider adding tests for the changed contract:

- **New status:** Update both backend enum and frontend `STATUSES`; test model
  validation, API input, board column, employer dropdown, and visual label.
- **New identity or ownership logic:** Add HTTP tests proving both permitted
  and forbidden users' access.
- **New application fields:** Update the Mongoose model, persistence path,
  API response, and whichever frontend uses the field.
- **Refresh behavior:** Keep initial loading, background refresh, visibility
  handling, unmount cleanup, and retry states functioning.
- **ATS changes:** Test validated AI response handling and the local fallback
  independently of an external API.

---

## 13. Common troubleshooting

### Board always displays an error

1. Confirm the backend is running and MongoDB is reachable.
2. Check the browser network panel for `GET /api/applications`.
3. Check that the request has an `Authorization: Bearer ...` header.
4. Confirm the JWT is still valid and the account role is `student`.
5. Verify the frontend `VITE_API_URL` matches the backend URL.

### A status change does not appear immediately on the student's board

The board polls every 30 seconds, and refreshes when the page becomes visible.
Press **Refresh** to request the latest status immediately. This implementation
does not use a push channel.

### Apply button is disabled

The gig ID is already in the current student's `GET /api/applications`
response. Check whether an application record already exists. The unique index
also prevents a duplicate application at the database level.

### Apply returns “This gig is no longer available”

The gig must be `open` at the time the POST request reaches the server. A gig
may have closed after the browser loaded the list; refresh the gig list.

### Employer gets a 404 for an application

The application may not exist, or its gig may not belong to the authenticated
employer. The API intentionally uses the same not-found behavior for both.

### ATS says no CV was found

The CV must exist with `userId` matching the student's account ID. The CV
Builder is tied to the authenticated student in the current Module 2
integration. Complete/save the CV while signed in as the student, then ask the
employer to recalculate the ATS result.

### ATS uses local skill matching

Check backend logs and `OPENROUTER_API_KEY`. The local fallback handles missing
configuration and OpenRouter/response errors. It compares normalized required
skills and does not assess project or education relevance.

---

## 14. Current design boundaries

Understanding what is not implemented helps prevent incorrect assumptions:

- “Real-time” is implemented as 30-second polling plus visibility/manual
  refresh, not WebSockets.
- Students can view status but cannot set it or move cards themselves.
- Employers can choose any valid status; there is no transition graph.
- There is no status-change timeline or audit log. `updatedAt` only records the
  latest document modification time.
- There is no status-change notification email in this application flow.
- Each student can create only one application per gig.
- The student board search filters applications already loaded into the
  browser; it is not a server-side paginated search.
- There is no pagination in the student/employer application list endpoints.
- The ATS score is advisory and separate from status.
- The sample board drawn on the public landing page is illustrative content;
  it is not populated from a user's application records.

These behaviors can be extended, but new realtime transport, status history,
notifications, pagination, or transition rules require coordinated changes to
the model, controller/routes, frontend, and tests.

---

## 15. A-to-Z change checklist

Before changing the feature, trace which layers are affected:

1. **A — Account identity:** Is the actor a student or employer? Does identity
   come from `req.user` rather than the request body?
2. **B — Board display:** Does the student board need a new card field, filter,
   count, or empty state?
3. **C — Controller:** Does the backend operation need different persistence,
   validation, ownership, or response handling?
4. **D — Data:** Does the Mongoose schema or index need a new field/index?
5. **E — Endpoint:** Does the route method, URL, payload, role middleware, or
   error behavior change?
6. **F — Frontend API:** Does the Axios request or response shape change?
7. **G — Gig relation:** Is the gig still open for a new application, and does
   the employer own it when updating an existing application?
8. **H — HTTP errors:** Are invalid input, unauthorized access, not-found,
   duplicate, and server failures surfaced truthfully?
9. **I — Indexes:** Does the database need a unique or query index? Is its
   deployment/build behavior understood?
10. **J — Job status:** Is the gig open, distinct from the application's own
    lifecycle status?
11. **K — Kanban values:** Are frontend and backend status strings identical?
12. **L — Loading:** Are loading, refresh, empty, and retry states still
    distinguishable?
13. **M — Matching:** Does ATS remain independent from application status?
14. **N — Notifications:** If added, should an employer status change send
    notifications, and how should failures be reported?
15. **O — Ownership:** Can the current employer prove ownership of the gig
    before seeing or mutating applicant data?
16. **P — Polling:** Is the refresh interval and cleanup still correct? Is a
    push transport actually needed?
17. **Q — Query:** Is student data filtered by the authenticated student's
    ID? Is employer data filtered by owned gigs?
18. **R — Response:** Does the response populate only the fields the UI needs?
19. **S — Status:** Is the new status supported in the model, UI column,
    employer selector, validation, and tests?
20. **T — Timestamps:** Does a write update `updatedAt` as expected?
21. **U — Unique application:** Can concurrent submissions still create a
    duplicate?
22. **V — Validation:** Are IDs and status input validated on the server?
23. **W — Workflows:** Have apply, read, employer update, and student refresh
    been tested as one end-to-end journey?
24. **X — eXternal services:** Can ATS function or degrade safely if OpenRouter
    is unavailable?
25. **Y — Your tests:** Do tests fail if the required behavior is accidentally
    removed?
26. **Z — Zero secrets:** Are API keys and JWT secrets kept out of source,
    documentation examples, and commits?

The main rule is to treat the model, API, authorization, UI, and tests as one
feature: a change to the meaning of an application should be reviewed in each
layer that reads or writes that application.
