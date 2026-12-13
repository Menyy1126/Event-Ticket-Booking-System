# Tixora — Event Ticket Booking System

Tixora is a full-stack event discovery and ticket booking application built as an Incubyte TDD assessment. Visitors can explore and search upcoming events; registered users can book tickets and manage eligible cancellations; administrators can manage events and ticket capacity.

**Source repository:** [Menyy1126/Event-Ticket-Booking-System](https://github.com/Menyy1126/Event-Ticket-Booking-System)

## Features

- Responsive event discovery with category, name, venue, date, and price filters.
- Event details with server-confirmed ticket price and availability.
- Account registration, login, logout, and session restoration through an HTTP-only cookie.
- User-scoped booking history and cancellation of eligible bookings.
- Admin-only event creation, editing, deletion, and seat additions.
- PostgreSQL transactions and constraints protect booking totals, seat availability, and price snapshots.
- INR pricing and event times displayed in Asia/Kolkata.

The API does not provide event descriptions or a separate all-events admin listing. Public event listings show upcoming events, and the admin screen uses that documented listing. Payments, notifications, and external event-provider integrations are outside the current scope.

## Technology

| Area | Stack |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, React Router, Tailwind CSS |
| Backend | Node.js 20+, TypeScript, Express, Zod |
| Authentication | JWT in a server-set HTTP-only cookie; Argon2 password hashing |
| Database | PostgreSQL, `pg`, versioned SQL migrations via `node-pg-migrate` |
| Testing | Vitest, React Testing Library, Supertest, Playwright |

## Run locally

### Prerequisites

- Node.js 20 or newer and npm.
- A local PostgreSQL server and a development database.

### Configure the backend

From the repository root, install workspace dependencies and create a private backend environment file:

```sh
npm install
```

Copy `backend/.env.example` to `backend/.env`. Set `DATABASE_URL` to your local development database, `JWT_SECRET` to a random secret of at least 32 characters, `JWT_EXPIRES_IN`, and `CORS_ORIGIN` (normally `http://localhost:5173`). Never use production credentials or commit `.env` files.

Create the development schema and seed a local admin account plus sample events:

```sh
cd backend
npm run migrate
npm run seed
cd ..
```

Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `backend/.env` before seeding. The seed command is for local development only.

### Configure and start the frontend

Copy `frontend/.env.example` to `frontend/.env`. Set `VITE_API_BASE_URL` to the backend origin, such as `http://localhost:4000` (omit `/api`). Then start each workspace in a separate terminal from the repository root:

```sh
npm run dev:backend
npm run dev:frontend
```

Open the Vite URL printed in the frontend terminal, normally `http://localhost:5173`. The backend health check is available at `http://localhost:4000/health`.

### Environment variables

The example files document available settings: [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example). `TEST_DATABASE_URL` must point only to the dedicated disposable `event_booking_test` database and be used with the `event_booking_test_user` role. The frontend `VITE_` settings are public configuration; never put secrets there.

## API overview

The API base path is `/api`. The full contracts, validation rules, responses, and status codes are in [API.md](API.md).

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register an account |
| `POST` | `/api/auth/login` | Public | Sign in and set the auth cookie |
| `POST` | `/api/auth/logout` | Public | Expire the auth cookie |
| `GET` | `/api/auth/me` | Signed in | Restore the current user |
| `GET` | `/api/events` | Public | List upcoming events |
| `GET` | `/api/events/search` | Public | Search and filter events |
| `GET` | `/api/events/:id` | Public | Read event details |
| `POST` | `/api/events` | Admin | Create an event |
| `PUT` | `/api/events/:id` | Admin | Update an event |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Increase event capacity |
| `POST` | `/api/events/:id/book` | Signed in | Book tickets |
| `GET` | `/api/bookings/me` | Signed in | View the caller's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancel an eligible booking |

## Tests and quality checks

Run commands from the repository root:

```sh
npm run test:frontend
npm run test:backend
npm run test:backend:integration
npm run test:e2e
npm run lint:frontend
npm run lint:backend
npm run typecheck:frontend
npm run typecheck:backend
npm run typecheck:e2e
npm run build:frontend
npm run build:backend
npm run format:check
```

Database integration and E2E commands load `backend/.env`, verify the dedicated test database identity and permissions before writes, and use isolated fixture data. Do not run them with a development or production database URL.

### Latest verified results — 2026-12-13

- Full recorded run: **222 passed, 0 failed, 0 skipped** — 151 backend unit, 18 PostgreSQL integration, 52 frontend unit, and 1 Playwright E2E case.
- Backend and frontend lint, all three typechecks, both production builds, and formatting check passed in that recorded run.
- During this README refresh, `npm run typecheck:e2e` passed and the Playwright journey passed **1/1**, recapturing the screenshots below from the running app with isolated test fixtures.
- An intermediate screenshot-refresh run failed on an outdated E2E fixture assertion; the assertion was corrected and the final E2E run passed.
- Coverage instrumentation was not run; no coverage percentage is claimed.

See the [full test report](docs/test-report/FINAL-QA.md) and [assessment evidence audit](docs/ASSESSMENT-AUDIT.md) for detail and limitations.

## Application screenshots

These are fresh Microsoft Edge screenshots captured by the Playwright journey on 2026-12-13. They show synthetic, isolated test fixtures in `event_booking_test`, not production users or events.

### Homepage — desktop

![Tixora homepage and upcoming events](docs/screenshots/events-desktop.png)

### Mobile view

![Tixora homepage on a mobile viewport](docs/screenshots/events-mobile.png)

### Login

![Tixora login page](docs/screenshots/login.png)

### Registration

![Tixora registration page](docs/screenshots/registration.png)

### Event booking

![Event details and ticket booking panel](docs/screenshots/event-booking.png)

### My bookings

![Authenticated user's booking history](docs/screenshots/my-bookings.png)

### Admin dashboard

![Admin event management dashboard](docs/screenshots/admin-events.png)

## Project and assessment documentation

- [Product requirements](PRD.md) · [Design and brand system](DESIGN.md) · [Architecture](ARCHITECTURE.md)
- [Database design](DATABASE.md) · [API contract](API.md) · [Agent guidance](AGENTS.md)
- [Assessment evidence audit](docs/ASSESSMENT-AUDIT.md) · [Final QA report](docs/test-report/FINAL-QA.md)
- [Reusable prompt templates](docs/prompt-templates/README.md) · [Prompt history guidance](prompts/README.md)

## My AI Usage

OpenAI Codex assisted with documentation and code review, test-first backend and frontend implementation, debugging, test execution, and this assessment documentation. An OpenAI image-generation tool created the existing Tixora logo asset. The developer selected and approved the product identity; subsequent work preserved the application name, logo, favicon, and brand colors. AI assistance did not add a runtime AI service or out-of-scope payment, messaging, or event-provider integrations.

The project conversation reference and its status are recorded in [`prompts/codex/README.md`](prompts/codex/README.md). The link is present in the project files but could not be independently opened with the available verification tools. No complete original Codex export is included, and no transcript has been reconstructed. Reusable templates are kept separately under [`docs/prompt-templates/`](docs/prompt-templates/README.md); they are not session records.

## Assessment gaps

- The assessment PDF/reference material was not available to compare; see the audit for requirements that remain unverified.
- No complete original AI session export is included. Only the existing project conversation reference is recorded.
- The available Git history does not demonstrate every Red-Green-Refactor stage, and earlier commits do not all contain AI co-author trailers. History was not rewritten.
- Coverage percentage was not measured.
