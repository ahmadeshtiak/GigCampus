# GigCampus

A MERN monorepo for the CSE471 GigCampus project. This foundation includes the
Module 1 Dynamic CV Builder feature and is prepared for the remaining team features.

## Setup

### 1. MongoDB

Create a MongoDB Atlas M0 cluster, database user, and network access entry.
In `server/.env`, set:

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>/<database>?retryWrites=true&w=majority
```

Never commit `.env`.

### 2. Backend

```bash
cd server
npm install
npm run dev
```

### 3. Frontend

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`.

### Optional sign-in providers

Email/password authentication works without additional providers. To enable phone
OTP, configure Twilio credentials in `server/.env` (`TWILIO_ACCOUNT_SID`,
`TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER`). To enable Google sign-in, set
the same OAuth web client ID as `GOOGLE_CLIENT_ID` in `server/.env` and
`VITE_GOOGLE_CLIENT_ID` in `client/.env`. Phone verification is rate limited;
SMS and Google sign-in return a setup error until their credentials are present.

## Profiles, verification, payments, and rankings

Student and employer accounts have separate role-based dashboards and profiles.
Students can submit a university ID; employers can submit a trade license for
private admin review. Administrator accounts must be provisioned by an
operator; there is no public admin registration. Admins can review documents,
ban accounts, resolve disputes, and inspect
aggregate transaction totals.

Employers can create sequential assignment milestones for hired students,
define subtasks and deadlines, and set a task payment amount. Students check off
subtasks and submit notes or deliverables; employers approve the submission or
request revisions before the next stage can be assigned. Assignment files are
available only to the assigned student and employer.

An approved milestone creates a pending payment. For fixed monthly gigs, a
payment obligation is generated after each full month from the hire date.
Students save payout details on their profiles; the related employer can view
them only on an outstanding payment. Employers record a transfer as sent,
students confirm receipt, and employers then finalize it into the student
ledger and employer receipts. GigCampus does not process or hold funds.
Receipts can be printed or saved as PDF, but are not guaranteed statutory VAT
invoices; SMEs should confirm required tax fields and treatment with their
accountant.

The public university leaderboard aggregates released student earnings and
student ratings. CV Builder supports an optional photo and user-defined
sections. Local illustrations are used for the landing page and dashboards.

## Feature ownership

- Eshtiak: CV Builder and LanguageTool
- Teammate: GitHub Portfolio Sync
- Teammate: AI Job Description Enhancer
- Mahadiul: Gig Search and alerts

## API

- `GET /api/health`
- `GET /api/demo/student`
- `GET /api/cv/:userId`
- `POST /api/cv`
- `POST /api/cv/grammar-check`

## GitHub Portfolio Sync

Students can link a GitHub username using a personal access token to sync
repositories, top languages, and recent commits. The token is used only for the
sync request and is not stored. All endpoints require JWT authentication.

- `POST /api/github/sync` - Sync a profile (`username` and `token` in the body)
- `GET /api/github/profile` - Retrieve the current user's synced profile
- `DELETE /api/github/unlink` - Remove the linked profile

## Saved Searches and Email Notifications

Implemented by Mahadiul Hasan (Module 1, Feature 4).

Students can create, view, update and delete saved searches based on keywords, skills, job type, work mode, experience level, minimum stipend and location.

Students can also enable or disable email alerts for individual saved searches. When a newly created gig matches an active saved search with email alerts enabled, the system sends a notification through the Resend Email API.

### Saved Search API

All endpoints require JWT authentication.

- `POST /api/saved-searches` - Create a saved search
- `GET /api/saved-searches` - Retrieve saved searches
- `PUT /api/saved-searches/:id` - Update a saved search
- `DELETE /api/saved-searches/:id` - Delete a saved search

### Gig Posting API

Authenticated employers can create new gig opportunities.

- `POST /api/gigs` - Create a new gig

### Email Configuration

Add the following variables to `server/.env`:

```env
RESEND_API_KEY=your_resend_api_key
EMAIL_FROM=your_resend_sender_address
```

Keep API keys and credentials private. Never commit `.env` to GitHub.
