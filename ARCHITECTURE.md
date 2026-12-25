# CareSlot architecture

## Request flow

```mermaid
flowchart LR
  U[Clinic coordinator] --> W[Browser workspace]
  W -->|GET schedule, POST booking or cancellation| A[Node HTTP API]
  A --> D[(SQLite database)]
  W -->|POST fictional note after user action| S[Summary endpoint]
  S -->|Responses API request| M[Configured language model]
  M --> S --> W
```

The browser renders the schedule and sends JSON requests to the same Node server. Appointment records are kept in SQLite. Notes are sent to the summary endpoint only when the user requests a summary, and neither notes nor summaries are written to the database.

## Data model

```mermaid
erDiagram
  DOCTORS ||--o{ APPOINTMENTS : attends
  DOCTORS {
    text id PK
    text name
    text specialty
    text color
    text initials
  }
  APPOINTMENTS {
    text id PK
    text doctor_id FK
    text patient_name
    text patient_email
    text starts_at
    text reason
    text status
    text created_at
  }
```

The partial unique index `one_active_booking_per_doctor_slot` allows only one row with `status = 'booked'` for each provider and start time. A cancelled booking no longer occupies the slot.

## Booking flow

1. The browser requests the appointments for a selected day.
2. The coordinator selects a provider and open time, then submits the booking form.
3. The API validates required fields and confirms the requested time is one of the offered slots.
4. SQLite inserts the booking. The unique index is the final authority for slot availability.
5. A uniqueness conflict returns HTTP 409. The browser displays that result and reloads the schedule.

Availability in the browser is a convenience for choosing a slot. It does not reserve the slot. The database constraint handles simultaneous requests.

## Note-summary flow

The user loads an example note or enters fictional text and presses **Summarize note**. The server sends it to the Responses API with instructions to summarize only information present in the note and not diagnose or recommend treatment. The response is shown as a draft. It is not stored.

## Trade-offs and limits

- SQLite keeps the local demo dependency-free and makes the uniqueness rule easy to inspect. A serverless deployment with several instances needs a shared database such as PostgreSQL.
- The app uses fixed demo providers and opening times. It does not model holidays, appointment durations, waitlists, or provider-specific calendars.
- There is no authentication, so this is not suitable for real patient information.
- The summary depends on an external model and an API key. With no key, the UI reports that summaries are unavailable while booking still works.
- The model output can omit or misstate details. A human must review it before any clinical use.
