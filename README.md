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
