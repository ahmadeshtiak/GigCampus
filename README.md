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
