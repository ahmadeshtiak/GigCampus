# Authenticity scanner and completion certificates [23201097]

## How it works

**Scanner.** When a student submits a file on a milestone, the server sends it to Copyleaks
(plagiarism + AI detection). The report shows on the milestone card. Approval is held while the
scan is pending (15 minutes at most); requesting a revision is always possible. ZIP files, images
and note-only submissions are not scanned. Submitted files are sent to Copyleaks, a third party.

**Certificates.** The employer opens Certificates and marks a hired student completed. All assigned
milestones must be approved (non-internships need at least one). The server then overlays student
name, SME name, gig title and dates on the template through Cloudinary. After that, no new
milestones can be added to that hire.

## Setup

Copy the new variables from `server/.env.example` into `server/.env`. No new npm packages.

**Scanner**
- `PLAGIARISM_PROVIDER=mock` shows a labelled demo result, no account needed.
- For real calls set `copyleaks`, your email and API key, and a webhook secret.
- Copyleaks can only report back to a public HTTPS address. Run `ngrok http 5000` and put the
  address in `COPYLEAKS_WEBHOOK_BASE_URL`.
- Keep `COPYLEAKS_SANDBOX=true` while testing (free, fake results). Use `false` for real scans (uses credits).
- Code file support depends on Copyleaks; an unsupported type shows as failed.

**Certificates**
- Put your Cloudinary cloud name, API key and secret in `.env`. The template
  (`server/assets/certificate-template.png`) is uploaded on first use.
- To change the template later, change `TEMPLATE_ID` in `certificateImageService.js` as well.
- The text font is Arial, so names written in Bangla script may not render.

## API

| Method | Path | Who |
|---|---|---|
| GET | `/api/scans/milestones/:id` | that student or employer |
| POST | `/api/scans/milestones/:id` | employer (retry) |
| POST | `/api/scans/webhook/...` | Copyleaks (signed URL) |
| GET | `/api/certificates` | student or employer |
| POST | `/api/certificates` `{ applicationId }` | employer |
