# Event Ticket Booking System

A full stack ticket booking application for discovering upcoming events, reserving tickets, managing bookings, and administering events.

## Features

- Responsive event discovery, category chips, search, venue, date and price filters, and pagination.
- Locally stored category artwork, responsive featured-event presentation, and detailed event booking panels.
- Admin overview cards derived from upcoming event and current-page inventory data.
- Event details and booking with server-authoritative availability and price.
- Account registration, cookie-based login, session restoration, and logout.
- Private booking history and eligible cancellation.
- Admin event creation, update, deletion, and seat additions with server-side role enforcement.
- INR display and event times formatted for Asia/Kolkata.

The API does not currently return event descriptions or provide a separate complete admin event listing. The frontend shows the fields the current API returns and uses the documented upcoming-events listing for admin event management.

## Project documentation

- [Product requirements](PRD.md)
- [Design system and Tixora brand tokens](DESIGN.md)
- [Architecture](ARCHITECTURE.md)
- [Database design](DATABASE.md)
- [API contract](API.md)
- [Agent and AI-history instructions](AGENTS.md)
- [Reusable future prompt templates](docs/prompt-templates/README.md)
- [Assessment evidence audit](docs/ASSESSMENT-AUDIT.md)
- [Latest test report](docs/test-report/FINAL-QA.md)

## Technology

- Frontend: React, TypeScript, Vite, React Router, Tailwind CSS.
- Backend: Node.js, TypeScript, Express, Zod, JWT in an HTTP-only cookie.
- Database: PostgreSQL with versioned migrations and `pg`.
- Tests: Vitest, React Testing Library, Supertest, Playwright.

## Architecture

The frontend is a React single-page application. It sends requests through one shared API client and keeps the JWT in the server-set HTTP-only cookie. The backend is an Express modular monolith; PostgreSQL is the source of truth for users, events, bookings, price snapshots, and ticket availability. Backend routes enforce authentication, admin roles, booking ownership, and transactional booking rules.

## Local setup

Requirements: Node.js 20 or newer, npm, and PostgreSQL.

1. Install workspace dependencies from the repository root:

   ```sh
   npm install
   ```

2. Copy `backend/.env.example` to `backend/.env` and set the required development database URL, a strong JWT secret, JWT expiry, and frontend CORS origin. Keep `.env` files private and never use production credentials for local work.

3. Create the local development database and set local PostgreSQL plus non-production seed admin credentials in `backend/.env`. From the `backend` directory, apply migrations and seed the admin and sample events:

   ```sh
   cd backend
   npm run migrate
   npm run seed
   cd ..
   ```

4. Copy `frontend/.env.example` to `frontend/.env`. Set `VITE_API_BASE_URL` to the backend origin (without `/api`); Vite proxies `/api` requests to that origin.

5. Start the backend and frontend in separate terminals from the repository root:

   ```sh
   npm run dev:backend
   npm run dev:frontend
   ```

The frontend is served by Vite. The backend health endpoint is `/health`.

## Environment variables

Backend variables and their purposes are listed in `backend/.env.example`; required settings include `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and `CORS_ORIGIN`. `TEST_DATABASE_URL` is reserved for the dedicated disposable test database and must not point to development or production. Seed administrator variables are only for the seed command.

The frontend's `VITE_API_BASE_URL` is public configuration, not a place for credentials. Currency and timezone display defaults are INR and Asia/Kolkata. The seed script requires `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`, only runs against a local non-production PostgreSQL server, and never logs either value.

## Tests and checks

From the repository root:

```sh
npm run test:frontend
npm run lint:frontend
npm run typecheck:frontend
npm run build:frontend
npm run test:backend
npm run lint:backend
npm run typecheck:backend
npm run build:backend
npm run typecheck:e2e
npm run test:e2e
npm run format:check
```

### Latest verified run — 2026-12-13

- Backend unit: **151 passed**.
- PostgreSQL integration: **18 passed** against the guarded dedicated test database.
- Frontend unit: **52 passed**.
- Playwright E2E: **1 journey passed**.
- Total: **222 passed, 0 failed, 0 skipped**.
- Backend/frontend lint, backend/frontend/E2E typechecks, backend/frontend production builds, and format check: **passed**.
- Coverage instrumentation was not run; no coverage percentage is claimed.

See [the full test report](docs/test-report/FINAL-QA.md) and [assessment audit](docs/ASSESSMENT-AUDIT.md) for evidence and limitations.

E2E tests launch the frontend and backend locally, use Microsoft Edge through Playwright, and require `TEST_DATABASE_URL` to identify only `event_booking_test` as `event_booking_test_user`. The E2E suite creates isolated, uniquely named rows and removes only those rows afterward. Do not point it at a development or production database.

Run backend PostgreSQL integration tests from the repository root. The script loads the backend environment file and runs database suites serially because each suite verifies the database and invokes the migration runner:

```sh
npm run test:backend:integration
```

The integration fixture verifies it is connected as `event_booking_test_user` to `event_booking_test` before applying migrations or creating test data. Only run this command after configuring the dedicated test database.

The latest executed test counts and quality-check results are recorded in [docs/test-report/FINAL-QA.md](docs/test-report/FINAL-QA.md). These results describe the commands actually run; they do not imply that missing assessment materials or historical AI exports have been recovered.

## Screenshots

Screenshots below were captured in Microsoft Edge from the running application during the Playwright journey. They show isolated event and account data created in the dedicated `event_booking_test` database.

### Upcoming events — desktop

![Event listing on desktop](docs/screenshots/events-desktop.png)

### Upcoming events — mobile

![Event listing on mobile](docs/screenshots/events-mobile.png)

### Admin event management

![Admin event management with seat addition](docs/screenshots/admin-events.png)

## My AI Usage

OpenAI Codex was used to inspect project documentation and code, write and run tests, diagnose setup and application issues, implement approved backend and frontend work, update documentation, and run automated and browser checks. An OpenAI image-generation tool was used to create the current Tixora logo asset. The developer supplied and approved the product identity; later frontend work preserves its name, logo, favicon, and colors. AI assistance has not added runtime AI, payment processing, or external event-provider services.

Reusable prompts created for future work are kept separately in [`docs/prompt-templates/`](docs/prompt-templates/). The root [`prompts/`](prompts/README.md) directory is reserved for genuine original conversation exports and real share links. No original project conversation export was found in the current working tree or Git history when the history workflow was restored. See [prompts/README.md](prompts/README.md) for the official export steps and privacy handling; prompt templates are not historical transcripts.
