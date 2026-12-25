# CareSlot build strategy

## Challenge fit

CareSlot is scoped to the Full Stack Developer Build example: a clinic appointment workflow that prevents duplicate bookings and uses AI to summarize visit notes. The project keeps the demo small enough to explain in a short walkthrough.

## Product flow

1. A coordinator chooses a date and provider and reviews open slots.
2. The coordinator enters fictional patient details and confirms a booking.
3. The server validates the request and writes the appointment.
4. The database rejects a second active appointment for the same provider and start time.
5. A coordinator can cancel a booking, releasing its slot.
6. The note assistant sends fictional text to an AI model only after the coordinator asks for a summary. The draft is displayed for review and is not stored.

## Implementation choices

| Area | Choice | Reason |
| --- | --- | --- |
| Browser UI | HTML, CSS, and JavaScript | Small dependency-free interface that is easy to inspect. |
| Local server | Node.js HTTP server | Keeps browser requests and database writes in one small service. |
| Local data | SQLite | Simple local setup and a database-enforced uniqueness rule. |
| Booking invariant | Partial unique index on provider and start time while status is booked | Availability can change after the page loads, so the database is the final authority. |
| Conflict response | HTTP 409 | Lets the UI explain that another request took the slot and refresh availability. |
| Note summaries | OpenAI Responses API, optional server key | Keeps the key on the server and makes the AI call explicit. |
| Note storage | Not stored | The sample workflow needs only to show a summary, not retain visit text. |

## Data model

`doctors` stores the demo providers. `appointments` stores provider ID, patient display details, appointment start time, reason, and status. A cancelled row remains in the table, but no longer occupies a slot. `app_meta` records that the fictional sample data was seeded.

## Validation plan

- Build the browser files with `npm run build`.
- Check JavaScript syntax with `node --check server.mjs` and `node --check app.js`.
- Manually check a new booking, a cancellation, a same-slot conflict response, and the unavailable-summary message when no API key is configured.
- With an API key, try the fictional sample note and inspect the returned draft.
- For a shared or serverless deployment, move appointments to PostgreSQL and keep the same unique constraint. Local SQLite is not shared between server instances.

The build and syntax checks completed for this source. The AI call and concurrent-booking behavior have not been exercised in a live environment. Do not describe those checks as completed until you run them yourself.

## Limits and next steps

- This demo has one clinic, fixed providers, fixed opening slots, and no login.
- SQLite is local to the Node process host. Multi-instance deployment needs a shared PostgreSQL database.
- Summaries depend on a configured AI API key. The AI output is a draft, and a qualified clinician must review it before use.
- Before a production clinic rollout, add authentication, clinic-specific calendars, persistence rules, and a reviewed deployment configuration.
