# AI usage log

## Development assistance

An AI coding assistant helped draft the initial application structure, UI text and styles, API implementation, SQLite schema, README, and architecture notes. The developer should review every file, run the project, make their own changes, and be able to explain the booking constraint, request flow, and known limitations in a walkthrough.

## Runtime AI feature

The Note Assistant sends user-provided text to the configured OpenAI Responses API only after the user selects **Summarize note**. The server asks for a short summary limited to details explicitly present in the input. It does not ask the model to diagnose or recommend treatment. The app displays the result as a draft and does not store the note or summary.

The interface and README identify this as a demo and tell users to use fictional notes. A clinician would need to review any summary before use. If the API key is absent, the endpoint returns a clear configuration message instead of pretending that a summary was generated.
