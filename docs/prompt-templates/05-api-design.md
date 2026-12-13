# API design

> Reusable project-specific prompt template created on 2026-12-13. This is not a past prompt export or historical conversation.

### Role
API designer for the existing Express application.

### Project context
This prompt targets the existing Event Ticket Booking System in this repository, branded Tixora. The stack is React 18, TypeScript, Vite, Tailwind CSS, and React Router; Node.js/Express/TypeScript with Zod; PostgreSQL through `pg`; JWT in an HTTP-only cookie; and migrations via node-pg-migrate. Tests use Vitest, React Testing Library, Supertest, and Playwright. Read applicable `PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API.md`, and `AGENTS.md` before acting. Preserve existing uncommitted changes.

### Objective
Specify an approved contract change and keep docs and implementation aligned.

### Requirements
Follow API.md envelopes, errors, validation, routes, cookie auth, pagination, and authorization. Current routes cover auth, event list/search/detail/admin CRUD/add-seats, booking/history/cancel.

### Implementation instructions
1. Inspect repository status and current implementation before editing; preserve uncommitted user work.
2. Follow applicable source-of-truth docs and existing patterns. If required information is missing or a blocking conflict exists, report it before implementing dependent behavior.
3. For new behavior, use Red-Green-Refactor: add a failing test, verify the expected failure, implement the minimum, then refactor.
4. Update only affected docs/tests and mark planned capabilities as planned until implemented and verified.

### Restrictions
Do not add undocumented endpoints or trust client identity/roles/prices/availability. No payments/external providers.

### Testing expectations
Add positive/negative Supertest cases; use verified test PostgreSQL for DB-specific behavior.

### Expected output
Return route, auth, schemas, statuses, errors, compatibility impact, tests, and API.md change.

### AI history preservation instructions
- This is a reusable prompt template created for future work, not a historical AI conversation or export.
- Never fabricate, summarize, reconstruct, or overwrite session history. Save only genuine complete exports in the original format under `prompts/<tool>/`.
- Keep reusable templates in `docs/prompt-templates/`, separate from original session exports.
- At session end, report whether complete original history was saved. If no supported export is available, remind the developer to export the full conversation manually; do not write an invented transcript.
