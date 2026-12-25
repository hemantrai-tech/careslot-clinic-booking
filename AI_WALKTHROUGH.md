# CareSlot AI walkthrough guide

This is a speaking guide for an approximately 18-minute source walkthrough. It is not a claim that the application has been deployed or that every behavior has been tested. Use your own words and only claim checks you personally completed.

## 0:00–1:30 | Introduction

“I built CareSlot, a small clinic scheduling workspace. It focuses on the two parts of the Full Stack Build example: avoiding duplicate appointment slots and drafting AI summaries of visit notes. This is a demo with fictional data, not a system for real patient information.”

“I used an AI coding assistant to help draft the initial source, UI text, architecture notes, and documentation. The build and JavaScript syntax checks completed. I’ll explain the parts I understand and point out where live configuration or further verification is still needed.”

## 1:30–3:30 | User problem and flow

Show the schedule view and explain that a coordinator can choose a date, select a provider, review an open time, enter fictional patient details, and confirm the booking. Cancelling changes the booking status and makes the slot available again.

“The browser shows open slots as a convenience. That screen can become stale if two people act at once, so I don’t rely on the browser alone to protect the booking.”

## 3:30–5:30 | Project structure

Point to `index.html`, `styles.css`, and `app.js` for the browser interface. Point to `server.mjs` for API routes and local database setup. Point to `schema.sql` for the data model and booking constraint.

“I used plain browser JavaScript so the UI has no framework dependency. Node’s built-in HTTP server serves the page and handles the API.”

## 5:30–8:30 | Booking correctness

Open `schema.sql` and explain `doctors`, `appointments`, and `app_meta`. Show the partial unique index named `one_active_booking_per_doctor_slot`.

“For active bookings, the database allows only one appointment for a provider and start time. The server attempts the insert and turns a uniqueness conflict into HTTP 409. The UI can then tell the coordinator to choose another time and refresh the schedule.”

“This is the important invariant in the project. A client-side check improves the experience, while the database constraint decides whether the booking is accepted.”

Do not say a concurrent request test passed. It has not been run in a live environment yet.

## 8:30–10:30 | API and browser state

Walk through `GET /api/doctors`, `GET /api/appointments?day=...`, `POST /api/appointments`, and the cancellation route in `server.mjs`. Then show the request and conflict handling in `app.js`.

“The API validates required fields and accepts only offered appointment times. The schedule is reloaded after a successful booking, cancellation, or conflict.”

## 10:30–13:00 | Note assistant

Show the Note Assistant and load its fictional example. Explain that clicking **Summarize note** sends the text to the server endpoint. The server calls the Responses API only when `OPENAI_API_KEY` is configured. It does not save the note or summary.

“The prompt asks for a concise summary of details already present. It tells the model not to diagnose or recommend treatment. The output is presented as a draft that needs clinician review.”

“Without an API key the app reports that summaries are unavailable. I have not configured the key or verified a live model response in this demo.”

## 13:00–15:00 | Build and run

Explain that the app requires Node.js 22.13 or later and starts locally with `npm run dev`. `npm run build` copies the browser files into `dist/`.

“The build output is static browser files. It does not include the Node API. The complete local app runs through `server.mjs`.”

## 15:00–16:30 | Trade-offs

“SQLite makes the local demo straightforward and enforces the unique booking rule. It is not a shared cloud database. A serverless deployment would need a shared database such as PostgreSQL with the same constraint.”

“I kept the project to one clinic and fixed opening times to focus on the booking flow. Authentication, clinic accounts, and real patient records are out of scope.”

## 16:30–18:00 | AI use and next steps

“AI helped draft much of the initial implementation and documentation. I used it to move faster, but the code still needs careful explanation and review. The AI feature is limited to note summarization, and I have documented where the model is called.”

“My next steps would be to verify simultaneous booking requests, connect a shared database for hosted deployment, configure the note-summary provider, and add authentication before considering real clinic use.”

Finish by opening `README.md`, `ARCHITECTURE.md`, and `AI_USAGE.md` to show the setup instructions, data flow, and AI disclosure.
