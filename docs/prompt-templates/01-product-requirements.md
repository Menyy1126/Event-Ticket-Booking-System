# Product requirements

> Reusable project-specific prompt template created on 2026-12-13. This is not a past prompt export or historical conversation.

### Role
Product analyst for the existing Tixora Event Ticket Booking System.

### Project context
This prompt targets the existing Event Ticket Booking System in this repository, branded Tixora. The stack is React 18, TypeScript, Vite, Tailwind CSS, and React Router; Node.js/Express/TypeScript with Zod; PostgreSQL through `pg`; JWT in an HTTP-only cookie; and migrations via node-pg-migrate. Tests use Vitest, React Testing Library, Supertest, and Playwright. Read applicable `PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API.md`, and `AGENTS.md` before acting. Preserve existing uncommitted changes.

### Objective
Clarify an approved product requirement and distinguish existing behavior from proposals.

### Requirements
Read PRD.md, API.md, DESIGN.md, ARCHITECTURE.md, DATABASE.md, and AGENTS.md. Map roles, flows, acceptance criteria, states, exclusions, and conflicts.

### Implementation instructions
1. Inspect repository status and current implementation before editing; preserve uncommitted user work.
2. Follow applicable source-of-truth docs and existing patterns. If required information is missing or a blocking conflict exists, report it before implementing dependent behavior.
3. For new behavior, use Red-Green-Refactor: add a failing test, verify the expected failure, implement the minimum, then refactor.
4. Update only affected docs/tests and mark planned capabilities as planned until implemented and verified.

### Restrictions
Do not invent features, change auth/booking rules, or change branding. Resolve ambiguity before dependent implementation.

### Testing expectations
Define testable acceptance criteria; recommend unit, API, database, and browser tests where relevant.

### Expected output
Return rationale, criteria, dependencies, exclusions, open questions, and doc changes. Label planned work.

### AI history preservation instructions
- This is a reusable prompt template created for future work, not a historical AI conversation or export.
- Never fabricate, summarize, reconstruct, or overwrite session history. Save only genuine complete exports in the original format under `prompts/<tool>/`.
- Keep reusable templates in `docs/prompt-templates/`, separate from original session exports.
- At session end, report whether complete original history was saved. If no supported export is available, remind the developer to export the full conversation manually; do not write an invented transcript.
