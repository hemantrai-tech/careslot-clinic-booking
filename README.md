# CareSlot

CareSlot is a small clinic workspace demo for scheduling appointments and drafting concise visit-note summaries. It is built around one important booking rule: a provider can have only one active appointment at a given time.

## What works

- Browse the clinic schedule by date and see open appointment slots for each provider.
- Book and cancel an appointment through the Node API.
- Reject a second booking for the same provider and start time at the database layer. A conflict returns HTTP 409.
- Draft a short note summary through the OpenAI Responses API when an API key is configured. The app does not save the note or the returned summary.
- Start with fictional sample appointments and a sample note so the demo is immediately understandable.

There is no login or role system in this demo. Use fictional names and notes only. The note summary is a draft for demonstration and must be reviewed by a qualified clinician before use.

## Run locally

Requirements are Node.js 22.13 or newer and npm.

```sh
npm run dev
```

Open `http://127.0.0.1:4173`. The app uses Node's built-in SQLite module, so no package installation is needed. The local database is created at `data/careslot.sqlite` and is ignored by Git.

AI summaries need a server-side `OPENAI_API_KEY`. Copy `.env.example` to `.env` and set the key, then restart the server. Node does not load `.env` files automatically, so in PowerShell you can start the app with:

```powershell
$env:OPENAI_API_KEY = "your key"
npm run dev
```

The key is used only by the server. The app sends the note text to the configured model only after the user presses **Summarize note**. No API key is required to use bookings.

## Booking correctness

`schema.sql` creates a partial unique index over `(doctor_id, starts_at)` for rows whose status is `booked`. The server attempts the insert directly and lets SQLite enforce this constraint. If two requests race for the same slot, one insert succeeds and the other receives a conflict response. The browser refreshes availability after a conflict.

Cancelling changes the row status to `cancelled`, which releases the slot while preserving the appointment record for the demo.

## Project files

```text
index.html              Clinic workspace UI
styles.css              Responsive visual styles
app.js                  Browser interactions and API calls
server.mjs              Node HTTP API and local SQLite database
schema.sql              Tables and booking uniqueness rule
ARCHITECTURE.md         Data flow, model, and design trade-offs
AI_USAGE.md             AI-assisted development and runtime behavior
```

## Deployment

This version is a Node server with a local SQLite database. It is suitable for local demos and a single persistent Node host. The `dist/` directory contains only the browser files, so serving `dist/` alone does not provide the booking API. Before deploying a multi-instance/serverless version, replace local SQLite with a shared PostgreSQL database and keep the same unique constraint there. A Vercel static deployment by itself is not a complete CareSlot deployment.

## Feature status

| Feature | Status |
| --- | --- |
| Provider and day schedule | Working with fictional demo data |
| Create and cancel bookings | Working against local SQLite |
| Same-provider slot conflict handling | Enforced by SQLite unique index |
| AI note summary | Working when `OPENAI_API_KEY` is configured |
| Authentication and clinic accounts | Not included |
| Shared cloud database | Not included |

## AI usage

See [AI_USAGE.md](./AI_USAGE.md) for a concise account of AI-assisted development and the runtime summarizer.

## Submission materials

- [Build strategy](./BUILD_STRATEGY.md) explains the scope, design choices, and validation status.
- [AI walkthrough guide](./AI_WALKTHROUGH.md) is an approximately 18-minute source walkthrough outline.
- [Architecture](./ARCHITECTURE.md) describes the request flow and database model.
- [Submission guide](./CareSlot_Submission_Guide.pdf) combines the build strategy and walkthrough outline in a printable PDF.
