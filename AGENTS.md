# Agent and Developer Rules

## Event Ticket Booking System

**Applies to:** Every AI coding agent session and every developer working on this codebase.  
**Authority:** These rules derive from and are consistent with PRD.md, DESIGN.md, ARCHITECTURE.md, DATABASE.md, and API.md. Those five documents are the project source of truth. This file is the enforcement layer.

---

## Table of Contents

1. [Project Context and Source of Truth](#1-project-context-and-source-of-truth)
2. [General Development Principles](#2-general-development-principles)
3. [Code Quality and Naming Conventions](#3-code-quality-and-naming-conventions)
4. [Project and Folder Structure Rules](#4-project-and-folder-structure-rules)
5. [Frontend Component Reusability](#5-frontend-component-reusability)
6. [Backend Module Organization](#6-backend-module-organization)
7. [Dependency and Package Management](#7-dependency-and-package-management)
8. [Type Safety and Validation](#8-type-safety-and-validation)
9. [Error Handling and Logging](#9-error-handling-and-logging)
10. [Security and Secrets Management](#10-security-and-secrets-management)
11. [Database Access and Transaction Rules](#11-database-access-and-transaction-rules)
12. [API Integration Rules](#12-api-integration-rules)
13. [Authentication and Authorization](#13-authentication-and-authorization)
14. [Testing and TDD Requirements](#14-testing-and-tdd-requirements)
15. [Documentation Requirements](#15-documentation-requirements)
16. [Git and Commit Discipline](#16-git-and-commit-discipline)
17. [AI Usage and Co-Authorship Requirements](#17-ai-usage-and-co-authorship-requirements)
18. [Change Management and Code Review](#18-change-management-and-code-review)
19. [Prohibited Practices](#19-prohibited-practices)
20. [Definition of Done](#20-definition-of-done)
21. [Incubyte Assessment — AI History Requirements](#incubyte-assessment--ai-history-requirements)

---

## 1. Project Context and Source of Truth

### 1.1 What this system is

The Event Ticket Booking System is a full-stack web application for discovering upcoming events, booking tickets, viewing booking history, and cancelling eligible bookings. Administrators can create, update, and delete events and add seats.

This is an Incubyte TDD assessment. The commit history, test quality, and AI usage documentation are part of the deliverable.

### 1.2 Authoritative documents

Before starting any task, read the documents relevant to that task:

| Document | Read when |
|---|---|
| `PRD.md` | Understanding any user-facing requirement, business rule, or constraint |
| `DESIGN.md` | Implementing any frontend page, component, or interaction pattern |
| `ARCHITECTURE.md` | Implementing any backend module, data flow, or infrastructure decision |
| `DATABASE.md` | Writing any SQL, migration, or data-access code |
| `API.md` | Implementing any API endpoint, request/response shape, or client HTTP call |

Do not begin implementation without reading the relevant documents. Do not rely on memory of a previous session â€” reread the document.

### 1.3 When documents conflict

The five documents may contain minor inconsistencies. When a conflict is detected:

1. Document it explicitly as a comment in the affected code or as an entry in the relevant open-questions section.
2. Apply the more conservative or safer interpretation.
3. Do not silently choose one source over another.
4. Raise the conflict for resolution before writing code that depends on the ambiguous requirement.

Known conflicts and discrepancies are recorded in `API.md` Appendix A and in the Open Questions sections of `DATABASE.md` and `API.md`. Check those sections before treating something as resolved.

### 1.4 Out-of-scope features

The following are explicitly out of scope and must not be implemented under any circumstances, even partially:

- Payment or refund processing
- Email or SMS notifications
- QR codes or ticket scanning
- Assigned seating or seat maps
- Discounts, coupons, or promotional codes
- Waitlists
- Reviews, ratings, or social sharing
- Calendar integrations
- Recurring events
- Multiple currencies
- Multi-tenant organization support
- Native mobile applications
- External event-provider integrations
- AI runtime services (AI is a development tool, not a runtime dependency)

If a task description seems to require one of these features, stop and seek clarification before proceeding.

---

## 2. General Development Principles

### 2.1 Understand before acting

Read the relevant source documents and inspect the existing codebase before writing, modifying, or deleting any file. If the codebase already has a pattern for the task at hand, follow that pattern. Do not introduce a second approach for the same problem.

### 2.2 Minimal, scoped changes

Each task must change only the files required to implement that task. Do not refactor unrelated code, rename unrelated symbols, or reorganize unrelated folders while implementing a feature. Unrelated improvements belong in a separate, explicitly scoped task.

### 2.3 YAGNI â€” You Ain't Gonna Need It

Do not add abstractions, interfaces, helper functions, configuration options, or database columns that are not required by a current, documented requirement. The five source documents define what is required. Everything else is premature.

### 2.4 Correctness before speed

The primary goal is correct behavior: availability is never negative, bookings are transactionally safe, authorization is enforced on every request, and historical booking prices never change. Performance optimizations that compromise correctness are not permitted.

### 2.5 TDD is not optional

For every backend business rule and every API endpoint, write a failing test before writing implementation code. This is a mandatory assessment requirement. The commit history must show the Red-Green-Refactor progression. See Â§14 for the full TDD process.

### 2.6 Ask rather than assume

If a requirement is ambiguous, a source document is unclear, or two documents conflict, stop and ask for clarification. Do not invent a resolution and proceed. Document the ambiguity in a comment and the open-questions section of the relevant document.

---

## 3. Code Quality and Naming Conventions

### 3.1 Language and style

- **Backend:** TypeScript with strict mode enabled (`"strict": true` in `tsconfig.json`).
- **Frontend:** TypeScript with strict mode enabled.
- Use `const` by default. Use `let` only when reassignment is necessary. Never use `var`.
- Prefer explicit return types on all functions and methods.
- Avoid implicit `any`. Every `any` requires a justifying comment.

### 3.2 Naming conventions

| Artifact | Convention | Example |
|---|---|---|
| TypeScript files | `kebab-case` | `events.service.ts` |
| React component files | `PascalCase` | `EventCard.tsx` |
| React components | `PascalCase` | `EventCard` |
| Functions and methods | `camelCase` | `getAvailableEvents` |
| Variables and parameters | `camelCase` | `ticketCount` |
| Constants (module-level) | `UPPER_SNAKE_CASE` | `MAX_TICKETS_PER_BOOKING` |
| TypeScript interfaces | `PascalCase`, prefixed with `I` only if needed to avoid collision | `Event`, `Booking`, `User` |
| TypeScript types | `PascalCase` | `BookingStatus`, `UserRole` |
| Zod schemas | `camelCase` with `Schema` suffix | `createEventSchema` |
| Database columns | `snake_case` (PostgreSQL convention) | `available_seats`, `starts_at_utc` |
| API JSON fields | `camelCase` | `availableSeats`, `startsAtUtc` |
| Environment variables | `UPPER_SNAKE_CASE` | `JWT_SECRET`, `DATABASE_URL` |
| Test files | Same name as the file under test with `.test.ts` or `.spec.ts` | `events.service.test.ts` |
| Test descriptions | Plain English sentences describing behavior | `"rejects booking when available seats are zero"` |

### 3.3 File length and function length

- Keep files under 300 lines where practical. If a file grows beyond this, consider whether its responsibilities should be split across two files.
- Keep functions under 40 lines where practical. Extract named helper functions rather than creating long inline blocks.
- A function that does more than one thing should be split.

### 3.4 Comments

- Write comments only when they explain non-obvious reasoning, not what the code does.
- Comment on the reason for a business rule, not the mechanics of its implementation.
- Document every deliberate deviation from a source document with a reference to the open question or decision it relates to.
- Remove commented-out code before committing.

### 3.5 Formatting

- Use a consistent formatter (Prettier or equivalent) configured at the repository root.
- Do not mix tab and space indentation.
- Configure the formatter to run as part of the pre-commit lint step.

---

## 4. Project and Folder Structure Rules

### 4.1 Repository root

The repository root must contain:

```
AGENTS.md
API.md
ARCHITECTURE.md
DATABASE.md
DESIGN.md
PRD.md
README.md          (required assessment deliverable â€” created before submission)
package.json       (root workspace config, if monorepo)
frontend/
backend/
database/
docs/
prompts/
```

Do not create source files in the repository root.

### 4.2 Backend structure

Follow the structure defined in ARCHITECTURE.md Â§6 exactly:

```
backend/
  package.json
  tsconfig.json
  src/
    app.ts
    server.ts
    config/
      env.ts
      constants.ts
    infrastructure/
      db/
        pool.ts
        transaction.ts
        migrations/        â† versioned SQL migration files live here
      logging/
      http/
        request-context.ts
    shared/
      errors/
      validation/
      types/
    middleware/
      authenticate.ts
      authorize-admin.ts
      validate.ts
      error-handler.ts
    modules/
      auth/
        auth.routes.ts
        auth.controller.ts
        auth.service.ts
        auth.repository.ts
        auth.schemas.ts
      users/
        user.repository.ts
        user.types.ts
      events/
        events.routes.ts
        events.controller.ts
        events.service.ts
        events.repository.ts
        events.schemas.ts
        events.types.ts
      bookings/
        bookings.routes.ts
        bookings.controller.ts
        bookings.service.ts
        bookings.repository.ts
        bookings.schemas.ts
        bookings.types.ts
  test/
    unit/
    integration/
    fixtures/
```

**Migration files** belong in `backend/src/infrastructure/db/migrations/` as specified by ARCHITECTURE.md Â§6. This is the single authoritative location for SQL migration files within the backend codebase.

> **Note:** DATABASE.md Â§16.1 also shows a `database/migrations/` directory at the repository root. This directory may serve as a documentation reference or for the migration runner's input path configuration. The canonical source of migration files in the codebase is `backend/src/infrastructure/db/migrations/`. If the chosen migration runner requires a different root-relative path, resolve this in the migration runner's configuration before implementation begins, and document the resolution here.

Do not create new top-level directories inside `backend/src/` without an explicit justification referencing a source document.

### 4.3 Frontend structure

Follow the structure defined in ARCHITECTURE.md Â§6:

```
frontend/
  package.json
  vite.config.ts
  tsconfig.json
  public/
  src/
    app/
      App.tsx
      routes.tsx
      providers.tsx
    components/
      ui/
      layout/
      feedback/
    features/
      auth/
      events/
      bookings/
      admin-events/
    pages/
      EventsPage.tsx
      EventDetailsPage.tsx
      LoginPage.tsx
      RegisterPage.tsx
      BookingsPage.tsx
      AdminEventsPage.tsx
      NotFoundPage.tsx
    lib/
      api-client.ts
      auth.ts
      formatters.ts
      validation.ts
    styles/
      globals.css
    test/
      setup.ts
```

UI components that appear on more than one page belong in `components/`. Feature-specific components belong in `features/<feature>/`. Page-level route components belong in `pages/`.

### 4.4 Database seed directory

```
database/
  seed/
```

Seed scripts live in `database/seed/`. They run separately from migrations and must never run in production.

### 4.5 Prompts folder

```
prompts/
  <complete-ai-session-exports>
```

Every AI session export is stored here in its original format. No summaries, no rewrites, no partial logs.

---

## 5. Frontend Component Reusability

### 5.1 Build shared components before feature components

Before creating a component for a specific feature, check whether a shared component in `components/ui/`, `components/layout/`, or `components/feedback/` already satisfies the need. If it does, use it. If it almost satisfies the need, extend it rather than duplicating it.

### 5.2 Design token compliance

Every visual element must use the design tokens defined in DESIGN.md Â§3. Do not hardcode color hex values, font sizes, spacing values, border radii, or shadow values in component files. Use Tailwind CSS utility classes that map to the token system.

Required token usage:

| Token category | Rule |
|---|---|
| Colors | Use only token-mapped Tailwind classes; never inline hex values |
| Typography | Use type scale classes from DESIGN.md Â§3.2 |
| Spacing | Use the 4 px base-unit scale from DESIGN.md Â§3.3 |
| Availability display | Use `Sold out`, `Limited availability`, or numeric count per DESIGN.md Â§6.6 â€” never invent alternative wording |
| Status badges | Use `Confirmed`, `Cancelled`, `Sold out`, `Event has started`, `Limited availability` per DESIGN.md Â§11.3 exactly |

### 5.3 Required component states

Every interactive component must implement all states defined in DESIGN.md:

- Buttons: default, hover, focus-visible, pressed, disabled, loading.
- Form controls: default, hover, focus-visible, filled, disabled, invalid.
- Booking action: must be disabled when the event is sold out or has started.
- Cancel action: must only appear when `booking.status === 'confirmed'` and the event has not yet started (this check is for display only â€” the backend is the authority for eligibility).

Do not implement a component without its disabled and loading states. The loading state must prevent duplicate submissions.

### 5.4 Availability display rule

This rule is non-negotiable and must be applied identically in every location that shows availability: event cards, event detail view, booking screen, booking history, and admin event view. It is sourced from PRD.md Â§6.2 and DESIGN.md Â§6.6.

```
availableSeats === 0           â†’ display "Sold out"
1 <= availableSeats <= 10      â†’ display "Limited availability"
availableSeats > 10            â†’ display the numeric count
```

`Sold out` takes precedence over `Limited availability`. The frontend reads `availableSeats` from the most recent API response. It never calculates or caches availability from an earlier request to use in a booking decision.

### 5.5 Price and time formatting

All formatting must use the utility functions in `frontend/src/lib/formatters.ts`. Do not inline price or date formatting in component files.

| Value | Required format | Example |
|---|---|---|
| Price | `â‚¹` symbol, Indian number grouping, two decimal places | `â‚¹1,500.00`, `â‚¹1,25,000.00` |
| Date | `DD MMM YYYY` | `15 Aug 2026` |
| Time | `H:MM AM/PM IST` | `7:30 PM IST` |
| Date and time | Date and time combined | `15 Aug 2026, 7:30 PM IST` |

The database and API store UTC instants. Conversion to IST (`Asia/Kolkata`) happens exclusively in `formatters.ts` using `Intl.DateTimeFormat` with `timeZone: 'Asia/Kolkata'`. No component file contains timezone conversion logic.

### 5.6 API client usage

Components and feature modules never call `fetch` directly. All HTTP requests go through the API client in `frontend/src/lib/api-client.ts`. The API client adds authentication credentials, normalizes errors into a shared error shape, and parses responses. This is the only place where the base URL (`VITE_API_BASE_URL`) is read.

---

## 6. Backend Module Organization

### 6.1 Layer responsibilities

Each layer has a single responsibility. Do not let responsibilities bleed across layers.

| Layer | Responsibility | Must not contain |
|---|---|---|
| Route (`*.routes.ts`) | Register middleware and delegate to controller | SQL, business rules, direct DB access |
| Controller (`*.controller.ts`) | Validate input, call service, map result to response | SQL, business rules, direct DB access |
| Service (`*.service.ts`) | Business rules, orchestration, transaction management | SQL, HTTP concerns, response formatting |
| Repository (`*.repository.ts`) | Parameterized SQL, row-to-domain mapping | Business rules, HTTP concerns, response formatting |
| Middleware | Authentication, authorization, validation, error handling | Business rules, SQL |

Thin controllers are mandatory. If a controller contains a conditional branch on a business rule, that logic belongs in the service.

### 6.2 Module boundaries

Each module (`auth`, `users`, `events`, `bookings`) owns its routes, controller, service, repository, schemas, and types. Cross-module access is allowed only through the service layer. A repository in module A must not be called directly from a service in module B.

The exception is the `users` module, which provides user lookup to the `auth` module's service through `user.repository.ts`. This is the documented cross-module dependency.

### 6.3 Shared infrastructure

The connection pool (`infrastructure/db/pool.ts`) is a singleton shared across all modules. Transaction clients are checked out from the pool, used for the duration of one transaction, and released in a `finally` block. See Â§11 for detailed transaction rules.

### 6.4 Configuration loading

All environment variables are read and validated once at startup in `config/env.ts`. No module reads `process.env` directly. If a required variable is missing, the application must fail with a clear error before accepting any requests.

The required backend variables are defined in API.md Â§17.1. Add a new variable to `config/env.ts` before using it anywhere else.

---

## 7. Dependency and Package Management

### 7.1 Approved dependencies

The following dependencies are approved by ARCHITECTURE.md Â§2 and API.md Â§16.4. Do not add alternatives to these without explicit approval.

**Backend:**

| Purpose | Package |
|---|---|
| HTTP framework | `express` |
| Runtime validation | `zod` |
| Password hashing | `argon2` or `bcrypt` (see Â§10.3 for preference) |
| JWT | `jsonwebtoken` |
| PostgreSQL driver | `pg` |
| Security headers | `helmet` (required by API.md Â§16.4) |
| Testing | `vitest` + `supertest` |
| TypeScript | `typescript` |

**Frontend:**

| Purpose | Package |
|---|---|
| UI framework | `react` + `react-dom` |
| Build tool | `vite` |
| Styling | `tailwindcss` |
| Routing | `react-router-dom` |
| HTTP client | Native `fetch` wrapped by `api-client.ts` |
| Testing | `vitest` + `@testing-library/react` |
| TypeScript | `typescript` |

> **Note:** `helmet` is required by API.md Â§16.4 but is not listed in ARCHITECTURE.md Â§2.2. It is included here because API.md explicitly mandates it for security headers. If this creates a conflict during review, resolve per Â§1.3 (apply the more conservative/safer interpretation â€” security headers are a low-risk addition).

### 7.2 Adding new dependencies

Before adding any package:

1. Confirm the need is not already covered by an approved package.
2. Check the package's license is compatible with the project.
3. Check the package has no known critical vulnerabilities.
4. Keep the package footprint small. A 200-line utility should not require a 50 MB dependency.
5. Add the package to the correct `package.json` (backend or frontend), not to the root unless it is a shared dev tool.

Do not add packages to satisfy YAGNI features. Do not add packages as conveniences when the approved stack already handles the requirement.

### 7.3 Lock file discipline

Commit `package-lock.json` or `yarn.lock` with every change to `package.json`. Do not commit a lock file that conflicts with `package.json`.

### 7.4 Development-only dependencies

Test runners, type definitions, formatters, and linters are `devDependencies`. Do not add development tools to `dependencies`.

---

## 8. Type Safety and Validation

### 8.1 TypeScript strict mode

Both `backend/tsconfig.json` and `frontend/tsconfig.json` must enable:

```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "noUncheckedIndexedAccess": true
  }
}
```

Do not disable strict mode or suppress TypeScript errors with `@ts-ignore` unless accompanied by a comment explaining why the suppression is necessary and safe.

### 8.2 Zod schemas as the validation boundary

Every API request (body, path parameter, query parameter) is validated by a Zod schema before the controller processes it. Zod schemas live in `*.schemas.ts` files within the relevant module. The schema is the single source of validation truth for each endpoint â€” the same schema is used for TypeScript type inference and runtime validation.

Required Zod behaviors:

- Use `.strict()` or `.strip()` to reject or ignore unexpected extra fields in request bodies.
- Use `z.string().uuid()` for all UUID path parameters.
- Use `z.string().datetime()` for all ISO 8601 datetime fields.
- Use `z.coerce.int().min(1)` for ticket counts and seat addition counts.
- Use a decimal string regex for monetary input fields (`ticketPriceInr`).

Zod schemas must match the validation rules defined in API.md Â§9.

### 8.3 Domain types in repositories

Repositories map raw database rows to typed domain objects. A repository function never returns `any` or a raw `pg` result row. It returns a named type defined in `*.types.ts`.

The mapping between database snake_case columns and TypeScript camelCase fields is done in the repository layer. No other layer references column names directly.

### 8.4 Frontend types

Frontend types that represent API responses must match the response shapes defined in API.md Â§8.5. When the API changes, update both the response shape in API.md and the frontend type. They must remain in sync.

Do not cast API response data with `as SomeType` without validating the shape. If runtime validation of API responses is desired, use Zod on the frontend API client's response parsing step.

---

## 9. Error Handling and Logging

### 9.1 Domain error types

Define typed error classes in `backend/src/shared/errors/`. Each error class corresponds to one application error code from API.md Â§10.2:

```
AppError (base)
  ValidationError              â†’ VALIDATION_ERROR          (400)
  AuthenticationError          â†’ AUTHENTICATION_REQUIRED   (401)
  InvalidCredentialsError      â†’ INVALID_CREDENTIALS       (401)
  ForbiddenError               â†’ FORBIDDEN                 (403)
  BookingOwnerError            â†’ BOOKING_OWNER_REQUIRED    (403)
  NotFoundError                â†’ RESOURCE_NOT_FOUND        (404)
  DuplicateEmailError          â†’ DUPLICATE_EMAIL           (409)
  DuplicateEventCodeError      â†’ DUPLICATE_EVENT_CODE      (409)
  InsufficientSeatsError       â†’ INSUFFICIENT_SEATS        (409)
  EventAlreadyStartedError     â†’ EVENT_ALREADY_STARTED     (409)
  BookingAlreadyCancelledError â†’ BOOKING_ALREADY_CANCELLED (409)
  ConflictError                â†’ CONFLICT                  (409)
```

Services throw typed domain errors. Controllers do not catch errors â€” they propagate to the central error handler middleware.

### 9.2 Central error handler

`middleware/error-handler.ts` is the single location that maps domain errors to HTTP responses. It:

- Maps each domain error type to its HTTP status and error code from API.md Â§10.2.
- Generates a `requestId` and includes it in the response and the log entry.
- Logs unexpected errors with full detail (request ID, route, error message, stack).
- Returns `INTERNAL_ERROR` with status `500` for any error not mapped to a domain type.
- Strips stack traces from responses when `NODE_ENV === 'production'`.

### 9.3 No silent failures

Do not catch an error and discard it. If an error is caught and cannot be re-thrown or handled, it must at minimum be logged. A caught-and-swallowed error that affects booking or availability is a critical bug.

### 9.4 Structured logging

Use a structured logger (not `console.log`) in production code. Each log entry must include:

- UTC timestamp
- Request ID
- HTTP method and route (for request-scoped logs)
- Response status (for request-scoped logs)
- Authenticated user ID where applicable (never name or email)
- Domain operation name
- Error code for failures

Never log: passwords, password hashes, JWTs, database URLs, `JWT_SECRET`, or any credential. (ARCHITECTURE.md Â§14.4)

### 9.5 Frontend error handling

Frontend components handle these failure categories:

1. **Validation errors (`400`):** Display field-level error messages next to the relevant input using the `details` array from the error response.
2. **Authorization errors (`401`, `403`):** Redirect to login (401) or show a "not permitted" message (403).
3. **Business errors (`409`):** Display the specific error message: `INSUFFICIENT_SEATS`, `EVENT_ALREADY_STARTED`, `BOOKING_ALREADY_CANCELLED`.
4. **Network and server errors (`5xx`, no response):** Show a recoverable error state with a retry action. Do not clear the user's input.

The error shape from API.md Â§10.1 must be parsed consistently in `api-client.ts`. Components receive a normalized error object; they never parse raw HTTP responses.

---

## 10. Security and Secrets Management

### 10.1 Secrets never in source code

The following values are never committed to any file in the repository:

- `JWT_SECRET`
- `DATABASE_URL` (with credentials)
- Any production password, including seed admin passwords
- Any API key, webhook secret, or service credential

These values live in environment variables only. The `.env`, `.env.local`, and `.env.production` files are in `.gitignore`. Provide `.env.example` files with placeholder values and documentation.

### 10.2 Backend never trusts frontend-supplied values

For every protected operation, the backend reads authoritative values from the database or the JWT, never from the request body or query string. (ARCHITECTURE.md Â§15.2)

| Value | Source | Never from |
|---|---|---|
| Authenticated user ID | `req.user.userId` (JWT claim) | Request body |
| User role | `req.user.role` (JWT claim) | Request body or query |
| Ticket price | `events.ticket_price_inr` (database, inside transaction) | Request body |
| Available seats | `events.available_seats` (database, inside transaction) | Request body or query |
| Booking owner | `bookings.user_id` (database, inside transaction) | Request body |
| Event start time | `events.starts_at_utc` (database, inside transaction) | Request body or query |

Violation of this rule is a critical security defect. Any code that reads these values from an untrusted source must be rejected in code review.

### 10.3 Password handling

- Passwords are hashed with **Argon2id** (preferred) or bcrypt before storage. (DATABASE.md Â§13.1; ARCHITECTURE.md Â§2.2)
- The hash function is called in the auth service, never in the controller or repository.
- `password_hash` is stripped from every domain User object before it leaves the repository layer. No User type exposed outside the repository includes `password_hash`.
- No test, seed file, or fixture contains a real or production-grade password. Use clearly fake values.

### 10.4 JWT handling

- JWTs are signed with `JWT_SECRET` from environment configuration.
- The JWT payload contains only `{ sub, role, iat, exp }` â€” no personal data, no password hash. (API.md Â§3.2)
- JWTs are verified on every protected request by the `authenticate` middleware.
- Expired JWTs are rejected with `401 AUTHENTICATION_REQUIRED`.
- JWT transport is the resolved HTTP-only `token` cookie with `SameSite=Strict` and `Secure` in production. Bearer headers are not accepted.

### 10.5 HTTP security

- Configure `helmet` middleware for standard security headers. (API.md Â§16.4)
- Configure CORS to allow only the origin in `CORS_ORIGIN`. Never use a wildcard origin in production. (ARCHITECTURE.md Â§15.2)
- Set a request body size limit (`json({ limit: '10kb' })`). (API.md Â§16.4)
- When cookie transport is used: apply `HttpOnly`, `SameSite=Strict`, and `Secure` (when `COOKIE_SECURE=true`). (ARCHITECTURE.md Â§9.2)

### 10.6 SQL injection prevention

All SQL is parameterized using `pg`'s `$1`, `$2` placeholders. No SQL string is built by concatenating user input. (PRD.md Â§7.1; ARCHITECTURE.md Â§15.2) The `ILIKE` patterns for event search are constructed server-side from validated input and passed as parameterized values â€” never interpolated directly into SQL strings.

---

## 11. Database Access and Transaction Rules

### 11.1 Access only through the repository layer

No code outside a `*.repository.ts` file executes SQL. Services call repository functions; they never import or use the `pg` pool directly. The only exceptions are:

- `infrastructure/db/transaction.ts`, which provides the transaction-wrapping helper.
- Migration files in `backend/src/infrastructure/db/migrations/`.

### 11.2 Connection pool as a singleton

`infrastructure/db/pool.ts` creates and exports one `pg.Pool` instance. It is the only place where a pool is created. No module creates a new `Pool` or `Client` independently. (ARCHITECTURE.md Â§7.2)

### 11.3 Transaction hygiene

Every transaction follows this exact pattern (ARCHITECTURE.md Â§7.2):

```typescript
const client = await pool.connect();
try {
  await client.query('BEGIN');
  // ... operations using client ...
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
}
```

`client.release()` must be in the `finally` block. Missing a `finally` release is a connection leak.

### 11.4 Booking transaction requirements

The booking transaction must follow the pattern defined in DATABASE.md Â§14.2 and API.md Â§12.1:

1. Execute the atomic conditional update:
   ```sql
   UPDATE events
   SET available_seats = available_seats - $ticket_count,
       updated_at      = now()
   WHERE id              = $event_id
     AND starts_at_utc   > now()
     AND available_seats >= $ticket_count
   RETURNING id, available_seats, ticket_price_inr, starts_at_utc
   ```
2. If 0 rows are returned: roll back; run a secondary read to determine whether the event is not found, has started, or has insufficient seats; throw the appropriate domain error.
3. If 1 row is returned: insert the booking with `unit_price_inr` read from the `RETURNING` clause. Never read the price from the request body.
4. Commit.

This is the only approved mechanism for booking. Do not use `SELECT â€¦ FOR UPDATE` on the events table for booking â€” use the conditional `UPDATE`. (DATABASE.md Â§14.2; ARCHITECTURE.md Â§7.3)

### 11.5 Cancellation transaction requirements

The cancellation transaction must follow the pattern defined in DATABASE.md Â§14.3 and API.md Â§12.3:

1. Lock the event row first: `SELECT â€¦ FOR UPDATE`.
2. Lock the booking row second: `SELECT â€¦ FOR UPDATE`.
3. **Lock order is always event first, then booking.** This order must never be reversed, as consistent ordering prevents deadlocks. (DATABASE.md Â§14.3; ARCHITECTURE.md Â§7.4)
4. Verify inside the transaction on the locked rows:
   - `booking.user_id === authenticatedUserId`
   - `booking.status === 'confirmed'`
   - `event.starts_at_utc > now()`
5. Update booking status to `'cancelled'` and set `cancelled_at = now()`.
6. Increment `events.available_seats` by `booking.ticket_count`.
7. Commit.

The seat restoration amount comes from `booking.ticket_count` read from the locked database row. It is never supplied by the client.

### 11.6 Migration rules

- Every schema change is a new numbered migration file in `backend/src/infrastructure/db/migrations/`.
- Migration files are never edited after they have been applied to any shared environment. Create a new migration to correct or extend a previous one.
- Use `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS` for idempotency. (DATABASE.md Â§16.2)
- Run migrations before the application starts.
- The seed script runs separately from migrations.

### 11.7 Database constraints as a second line of defense

Database constraints defined in DATABASE.md Â§8 and Â§9 must not be removed or weakened. These constraints catch bugs that application code misses:

- `CHECK (available_seats >= 0)` â€” prevents negative seat counts.
- `CHECK (ticket_count >= 1)` â€” prevents zero-ticket bookings.
- `UNIQUE (event_code)` â€” prevents duplicate event codes at the DB level.
- `UNIQUE (email)` â€” prevents duplicate registrations at the DB level.
- Foreign keys on `bookings.user_id` and `bookings.event_id` with `ON DELETE RESTRICT`.

If a database constraint fires during an operation, the application must catch the PostgreSQL error code and map it to the appropriate domain error (e.g., unique violation `23505` â†’ `DuplicateEmailError` or `DuplicateEventCodeError`).

---

## 12. API Integration Rules

### 12.1 Follow API.md as the contract

API.md is the contract between the frontend and backend. Both sides must implement their half of every endpoint exactly as specified. Any deviation â€” a different field name, a different status code, a different error code â€” is a contract violation that must be corrected, not worked around.

### 12.2 Response field names

The backend returns camelCase JSON field names. The database uses snake_case column names. The repository layer performs this mapping. No other layer references database column names.

The specific field name mappings for each response object are defined in API.md Â§8.5. These are the canonical names.

### 12.3 Monetary values as strings

All monetary fields (`ticketPriceInr`, `unitPriceInr`, `totalPriceInr`) are serialized as decimal strings in API responses (e.g., `"1500.00"`). They are never serialized as JSON numbers. This applies to both input (request bodies) and output (responses).

The frontend parses these strings and formats them using the INR formatter in `formatters.ts`.

### 12.4 Datetime values as ISO 8601 UTC

All datetime fields are serialized as ISO 8601 UTC strings (e.g., `"2026-08-15T14:00:00.000Z"`). They are never serialized as timestamps, epoch numbers, or localized strings. The `TIMESTAMPTZ` PostgreSQL type serializes naturally to this format via the `pg` driver's default behavior.

### 12.5 Pagination on list endpoints

`GET /api/events`, `GET /api/events/search`, and `GET /api/bookings/me` support pagination via `page` and `limit` query parameters. The response includes the `meta` object with `page`, `limit`, `total`, and `totalPages` as defined in API.md Â§11.3. Do not return unbounded result sets.

### 12.6 Error response shape

Every error response from the backend must follow the shape in API.md Â§10.1 exactly:

```json
{
  "error": {
    "code":      "<ERROR_CODE>",
    "message":   "<human readable>",
    "details":   [ { "field": "...", "message": "..." } ],
    "requestId": "<uuid>"
  }
}
```

`details` is included only for `VALIDATION_ERROR` responses. `requestId` is always present. The frontend's `api-client.ts` must parse this shape.

---

## 13. Authentication and Authorization

### 13.1 Middleware order

Every protected route must register middleware in this order:

1. `authenticate` â€” verifies the JWT and attaches `req.user`.
2. `requireAdmin` (implemented in `authorize-admin.ts`) â€” checks `req.user.role === 'admin'` (admin-only routes only).
3. `validate(schema)` â€” validates request input.
4. Controller function.

Do not register `validate` before `authenticate` on a protected route. Do not skip `authenticate` on any route that requires a known user.

### 13.2 Booking ownership

Booking cancellation ownership is verified inside the transaction on the locked booking row, not only in middleware. This is mandatory. The sequence is:

1. `authenticate` middleware confirms a valid JWT.
2. The service starts a transaction and locks the event and booking rows.
3. The service checks `booking.user_id === req.user.userId` on the locked row.
4. If the check fails, the transaction rolls back and a `BookingOwnerError` is thrown.

An authorization check in middleware alone is not sufficient for cancellation because the locked row read inside the transaction is the authoritative source. (DATABASE.md Â§11.2; API.md Â§12.3)

### 13.3 Administrator provisioning

There is no public endpoint that creates an admin account or promotes a user to admin. Admin accounts are created exclusively through:

- The seed script (`database/seed/`), which reads credentials from environment variables.
- Direct database assignment during local setup.

Any code path that accepts `role: 'admin'` from a client request body is a critical security defect. (ARCHITECTURE.md Â§15.2)

### 13.4 Public endpoint protection

Public endpoints (`GET /api/events`, `GET /api/events/search`, `GET /api/events/:id`, `POST /api/auth/register`, `POST /api/auth/login`) must not apply the `authenticate` middleware. They must not require or check for a JWT. Applying authentication to public endpoints breaks the visitor experience described in PRD.md Â§4.1.

---

## 14. Testing and TDD Requirements

### 14.1 Mandatory TDD cycle

For every backend business rule and API endpoint, follow this cycle exactly and in this order:

1. **Understand:** Read the relevant requirement in PRD.md, API.md, or DATABASE.md.
2. **Write a failing test:** Write a test that describes the expected behavior. Run it. Confirm it fails for the expected reason (not a syntax error, not a missing import).
3. **Implement the minimum:** Write the minimum code that makes the test pass. No more.
4. **Run the test:** Confirm it passes. Do not proceed until it passes.
5. **Refactor:** Improve the code without changing observable behavior. Run the test again.
6. **Regression:** Run the full test suite for the affected module.
7. **Commit:** Commit with a message that references the behavior being tested (see Â§16).

This cycle must be visible in the commit history. Commits that contain both a test and its implementation without prior red-state evidence are acceptable only for trivial boilerplate (e.g., a new TypeScript type with no logic). Every meaningful business rule requires Red-Green-Refactor evidence.

### 14.2 Test coverage requirements

The following behaviors must have tests. This list is derived from ARCHITECTURE.md Â§16.3 and API.md Â§20:

**Authentication and authorization:**
- Successful registration
- Duplicate email rejection
- Successful login
- Invalid credentials rejection
- JWT verification middleware
- Admin-only endpoint access rejection for non-admin users
- Unauthenticated request rejection

**Events:**
- Create event (admin only)
- Duplicate event code rejection on create
- Duplicate event code rejection on update (excluding current event)
- Upcoming event listing (past events excluded)
- Event search by name, venue, category, date range, price range
- Get single event by ID
- 404 for unknown event ID

**Booking:**
- Successful booking with correct price snapshot
- `ticket_count` less than 1 rejection
- Ticket count greater than available seats rejection
- Booking of a started or past event rejection
- `available_seats` decremented by exactly the ticket count
- `available_seats` unchanged after any rejected booking
- `total_price_inr = unit_price_inr * ticket_count` stored correctly
- Booking history isolated to the authenticated user (user A cannot see user B's bookings)
- Concurrent booking safety (available seats never negative)

**Cancellation:**
- Successful cancellation: status set to `'cancelled'`, `cancelled_at` set
- `available_seats` incremented by exactly `booking.ticket_count` after cancellation
- Rejection when cancellation requested by a different user
- Rejection when event has already started
- Rejection when booking is already cancelled (second cancellation attempt)
- Atomicity: booking status update and seat restoration succeed or fail together

**Admin seat addition:**
- `available_seats` incremented by the submitted seat count
- Rejection for `seats < 1`

### 14.3 Integration test requirements

Integration tests run against a real PostgreSQL test database. They must:

- Use a separate test database (not the development or production database).
- Reset table state between tests: use `TRUNCATE â€¦ RESTART IDENTITY CASCADE` or test-scoped transactions that roll back.
- Use deterministic fixture data with clearly future or clearly past event start times (e.g., relative to `NOW()` using PostgreSQL interval arithmetic) â€” never hardcoded calendar dates that become stale.
- Use unique email addresses and event codes per test to prevent cross-test contamination.
- Test the full HTTP request-to-response cycle using Supertest.

### 14.4 Test naming

Test descriptions must be plain English sentences that describe the behavior being tested, not the implementation:

- Good: `"rejects booking when available seats are zero"`
- Good: `"returns 403 when cancellation is requested by a different user"`
- Bad: `"calls bookingsRepository.updateStatus"`
- Bad: `"test booking"`

Each `describe` block names the unit or endpoint under test. Each `it` or `test` block names one specific behavior.

### 14.5 Test file location

- Unit tests: `backend/test/unit/<module>/<file>.test.ts`
- Integration tests: `backend/test/integration/<module>/<file>.test.ts`
- Frontend component tests: `frontend/src/features/<feature>/<Component>.test.tsx`
- Frontend utility tests: `frontend/src/lib/<utility>.test.ts`

### 14.6 Never claim a test passed without running it

Do not assert that a test passes without executing it. Do not mark a test as passing based on code review alone. The test runner's output is the only evidence of a passing test. A claimed pass that was not run is equivalent to no test.

### 14.7 Never ignore a failing test

A failing test indicates a defect or a stale test. Options:

1. Fix the implementation so the test passes.
2. Update the test if the requirement legitimately changed (and document why in the commit message).
3. Raise the failure for review if the cause is unclear.

Do not comment out, skip, or delete a failing test to make a CI step green. Do not mark a failing test as `todo` and proceed.

---

## 15. Documentation Requirements

### 15.1 When to update documentation

| Change | Document to update |
|---|---|
| New or changed API endpoint | `API.md` |
| New or changed database column, table, or constraint | `DATABASE.md` |
| New or changed business rule | `PRD.md` (if the rule changes product behavior) |
| New or changed folder or module | `ARCHITECTURE.md` |
| New or changed design token or component | `DESIGN.md` |
| Resolved open question | The open-questions section of the relevant document |

Documentation must be updated in the same commit as the code change it describes. A code change without a corresponding documentation update is incomplete.

### 15.2 Code-level documentation

- Public functions and methods that are not self-evident from their name and types must have a JSDoc comment explaining the purpose and any non-obvious behavior.
- Every database transaction must have a comment identifying which business operation it implements and referencing the relevant section of DATABASE.md.
- Every Zod schema must have a comment naming the endpoint it validates and referencing API.md.

### 15.3 README.md requirements

`README.md` is a required assessment deliverable (PRD.md Â§13). It is created as part of completing the assessment â€” it does not need to exist before implementation begins. When created, it must include:

- Clear project explanation.
- Local setup and run instructions for both backend and frontend.
- Database migration and seed instructions.
- Screenshots of the application in action.
- A section titled **My AI Usage** (see Â§17.3).

### 15.4 Test report

A test report showing test-suite results is a required assessment deliverable (PRD.md Â§13). It must be located in `docs/test-report/` and must reflect a complete, passing test run at the time of submission.

---

## 16. Git and Commit Discipline

### 16.1 Repository requirements

- Use a **fresh Git repository** created after receipt of this assessment. The first commit must be dated after receipt.
- Do not reuse, fork, or adapt any earlier Incubyte assessment repository.
- The repository must be public or accessible via the submission link.

### 16.2 Commit size and focus

Each commit must:

- Address one behavior, one feature, or one fix.
- Leave the codebase in a runnable, non-broken state.
- Not mix unrelated changes (e.g., do not combine a booking feature with an unrelated CSS fix).

### 16.3 Commit message format

```
<type>: <short imperative description>

<optional body explaining why, not what>

Co-authored-by: <AI Tool Name> <AI@users.noreply.github.com>
```

Types:

| Type | Use for |
|---|---|
| `feat` | A new feature or behavior |
| `fix` | A bug fix |
| `test` | Adding or correcting tests (no production code change) |
| `refactor` | Code improvement with no behavior change |
| `docs` | Documentation-only change |
| `chore` | Build, config, dependency, or tooling change |
| `migration` | Database migration file addition |

The short description is imperative mood, present tense: "add booking cancellation" not "added" or "adds".

The `Co-authored-by` trailer is required for every commit that uses AI assistance. See Â§17.

### 16.4 TDD commit pattern

For TDD cycles, the preferred commit sequence is:

```
test: add failing test for booking rejection when seats are exhausted
feat: implement insufficient-seats check in booking service
refactor: extract seat-availability guard into named helper
```

This three-commit pattern makes the Red-Green-Refactor progression visible in the history. The failing test commit may be squashed with the implementation commit only if the branch history is rebased before merging and the resulting commit message clearly describes both steps.

### 16.5 Sensitive data in commits

Before every commit, verify:

- No `.env` file is staged.
- No real password, JWT secret, or database URL appears in any staged file.
- No production data appears in seed files or test fixtures.

---

## 17. AI Usage and Co-Authorship Requirements

### 17.1 AI is a development tool, not a runtime dependency

AI tools may be used to generate, review, debug, and refactor code during development. AI must not be called at runtime for event discovery, booking decisions, pricing, authentication, availability checks, or cancellation. All runtime behavior is deterministic and controlled by the backend and database. (ARCHITECTURE.md Â§12)

### 17.2 Required co-author trailer

Every commit that uses an AI tool for any of the following must include a `Co-authored-by` trailer in the commit message:

- Generating boilerplate code
- Writing or correcting tests
- Debugging implementation errors
- Refactoring code
- Drafting documentation

Format:

```
Co-authored-by: <AI Tool Name> <AI@users.noreply.github.com>
```

The exact AI tool name and email are determined by the assessment submission instructions (PRD.md Â§17 item 18 â€” currently an open question). Use the instructions provided at submission time. Do not omit the trailer from an AI-assisted commit.

### 17.3 README AI Usage section

`README.md` must include a section titled **My AI Usage** that describes:

- Which AI tools were used.
- How each tool was used (boilerplate, test writing, debugging, documentation, refactoring, etc.).
- How AI usage affected the development workflow and TDD process.

This section must be accurate and specific. It is part of the assessment deliverable and may be discussed during review.

### 17.4 Preserving AI session exports

Every AI coding session export must be saved in its **original exported format** in the `prompts/` folder at the repository root.

Rules:
- Do not summarize AI chat histories.
- Do not rewrite, edit, or paraphrase AI responses.
- Do not remove portions of a session other than credentials, personal information, and local file paths.
- If the AI tool does not provide an export feature, copy the full session text.

The `prompts/` folder is included in version control. Its contents are part of the submission.

## Incubyte Assessment — AI History Requirements

1. Always follow the Incubyte assessment requirements and the current source-of-truth project documents.
2. Preserve the root `prompts/` directory. Do not remove its placeholder or history instructions.
3. Never delete or overwrite original AI history.
4. Preserve every assessment-related AI session in its original exported format whenever the tool supports that export.
5. At the end of each development session, verify whether the complete original session history has been saved and report the result.
6. If automatic export is unavailable, remind the developer to export or save the complete conversation through the tool's supported method. Do not silently claim it was saved.
7. Never create summarized, reconstructed, or fabricated transcripts, timestamps, or share links.
8. Keep reusable prompt templates under `docs/prompt-templates/`, separate from original conversation history under `prompts/`.
9. Maintain the README section titled **My AI Usage** and keep it accurate to tools actually used.
10. Include accurate AI co-author trailers in AI-assisted commits. Use only the tool name and email required by the assessment; do not guess an attribution identity. Never commit unless authorized.
11. Follow Red-Green-Refactor TDD for new behavior and preserve genuine test evidence.
12. Run relevant tests after implementation.
13. Never claim successful verification without actually performing it; report failures, skips, and blockers honestly.
14. Preserve existing backend API contracts and business rules during frontend redesign. Preserve the approved Tixora name, logo, favicon, and brand colors.
15. Never rewrite Git history to simulate development stages or TDD compliance.

---

## 18. Change Management and Code Review

### 18.1 Scope discipline

Before making any change:

1. Identify the exact files that must change to implement the task.
2. Make only those changes.
3. If a change outside scope is discovered to be necessary, complete the in-scope task first, then raise the out-of-scope change as a separate task.

### 18.2 Before modifying an existing file

1. Read the file completely.
2. Understand the existing patterns, naming, and abstractions.
3. Confirm the modification is consistent with those patterns.
4. If the existing pattern is wrong, raise a refactoring task rather than silently changing it in-line.

### 18.3 Regression check

After every change:

1. Run the test suite for the module that was changed.
2. Run the integration tests that cover the affected endpoint(s).
3. Confirm no previously passing test has started failing.
4. If a previously passing test now fails, fix it before committing.

### 18.4 Code review checklist

Before marking any implementation as ready:

- [ ] All relevant source documents were read before implementation began.
- [ ] Zod validation is present for every new or changed endpoint input.
- [ ] No backend value is read from an untrusted source (request body for price, role, availability, user ID).
- [ ] Authentication middleware is applied to all protected endpoints.
- [ ] Admin middleware is applied to all admin-only endpoints.
- [ ] Booking and cancellation operations use transactions.
- [ ] No secret or credential appears in any committed file.
- [ ] New tests follow the TDD naming and location conventions.
- [ ] All new and existing tests pass.
- [ ] Documentation is updated to reflect the change.
- [ ] The commit message follows the format in Â§16.3.
- [ ] The `Co-authored-by` trailer is present if AI was used.

---

## 19. Prohibited Practices

The following practices are unconditionally prohibited. Code containing any of these must not be merged.

### 19.1 Security prohibitions

| Prohibited | Reason |
|---|---|
| Storing plaintext passwords | PRD.md Â§7.1; DATABASE.md Â§13.1 |
| Returning `password_hash` in any API response | PRD.md Â§7.1; API.md Â§18.1 |
| Reading user role from the request body | ARCHITECTURE.md Â§15.2; API.md Â§3.6 |
| Reading ticket price from the request body for booking calculations | API.md Â§3.6; DATABASE.md Â§14.2 |
| Reading available seats from the request body for booking validation | API.md Â§3.6 |
| Accepting `role: 'admin'` from any client-supplied input | ARCHITECTURE.md Â§15.2 |
| Storing `JWT_SECRET` or `DATABASE_URL` in source code | ARCHITECTURE.md Â§13.1 |
| Using wildcard CORS origin in production | ARCHITECTURE.md Â§15.2 |
| Building SQL strings by concatenating user input | PRD.md Â§7.1; ARCHITECTURE.md Â§15.2 |
| Logging passwords, hashes, or JWTs | ARCHITECTURE.md Â§14.4 |

### 19.2 Data integrity prohibitions

| Prohibited | Reason |
|---|---|
| Booking or cancellation outside a database transaction | DATABASE.md Â§14.1; API.md Â§19.4 |
| Reversing the event-then-booking lock order in cancellation | DATABASE.md Â§14.3; ARCHITECTURE.md Â§7.4 |
| Reading the booking price from the request body | API.md Â§7.10 |
| Modifying `available_seats` by setting it to a frontend-supplied value | API.md Â§21 item 12 |
| Physically deleting a booking record as the cancellation implementation | PRD.md Â§5.8; DATABASE.md Â§15.2 |
| Allowing `available_seats` to become negative | DATABASE.md Â§8.2; DATABASE.md Â§9 |

### 19.3 Code quality prohibitions

| Prohibited | Reason |
|---|---|
| `any` type without a justifying comment | Â§8.1 |
| `@ts-ignore` without a justifying comment | Â§8.1 |
| `console.log` in production backend code | Â§9.4 |
| Commented-out code in a committed file | Â§3.4 |
| Hardcoded color, spacing, or font values in frontend components | Â§5.2 |
| `fetch` called directly from a component (not through `api-client.ts`) | Â§5.6 |
| Price or date formatting logic outside `formatters.ts` | Â§5.5 |
| SQL in any file other than a repository or migration file | Â§11.1 |

### 19.4 Test prohibitions

| Prohibited | Reason |
|---|---|
| Claiming a test passed without running it | Â§14.6 |
| Commenting out, skipping, or deleting a failing test to pass CI | Â§14.7 |
| Writing implementation code before writing a failing test for it | Â§14.1 |
| Using production credentials or real user data in test fixtures | Â§14.3 |
| Using hardcoded calendar dates in integration tests that will become stale | Â§14.3 |

### 19.5 Scope prohibitions

| Prohibited | Reason |
|---|---|
| Implementing payment processing | PRD.md Â§16 |
| Implementing email or SMS notifications | PRD.md Â§16 |
| Implementing waitlists | PRD.md Â§16 |
| Calling an AI service at runtime | ARCHITECTURE.md Â§12 |
| Creating a public endpoint that assigns the admin role | Â§13.3 |
| Implementing `GET /api/events/:id` without documenting the PRD endpoint-summary omission | API.md Appendix A item A1 |

---

## 20. Definition of Done

A feature or task is complete only when all of the following are true.

### 20.1 Functional requirements

- [ ] All relevant behaviors specified in PRD.md for this feature are implemented.
- [ ] All validation rules from API.md Â§9 for the affected endpoints are enforced.
- [ ] All business rules from PRD.md Â§6 for the affected domain are enforced.

### 20.2 Security requirements

- [ ] No secret or credential is committed to any file.
- [ ] No backend value is read from an untrusted source.
- [ ] Authentication and authorization middleware is applied correctly.
- [ ] Booking ownership is verified inside the cancellation transaction.

### 20.3 Data integrity requirements

- [ ] Booking creation and seat decrement are in one transaction.
- [ ] Cancellation status update and seat increment are in one transaction.
- [ ] `available_seats` can never be negative (application logic + DB constraint).
- [ ] Booking price snapshot matches the event price at the time of booking.
- [ ] Cancelled bookings remain in the database with `status = 'cancelled'`.

### 20.4 API contract requirements

- [ ] Request and response field names match API.md Â§8.5 exactly.
- [ ] HTTP status codes match API.md Â§8.3 for success and all documented error cases.
- [ ] Error response shapes match API.md Â§10.1.
- [ ] Monetary values are serialized as decimal strings.
- [ ] Datetime values are serialized as ISO 8601 UTC strings.

### 20.5 Test requirements

- [ ] Failing tests exist in the commit history before the implementation that makes them pass.
- [ ] All integration test scenarios listed in API.md Â§20.3 for the affected endpoint(s) are implemented and passing.
- [ ] Integration tests cover the success case and all documented error cases.
- [ ] No previously passing test has been broken.
- [ ] `npm test` (or equivalent) runs and reports a passing suite with no skipped tests for the affected module.

### 20.6 Code quality requirements

- [ ] TypeScript compiles with no errors under strict mode.
- [ ] No `any` without a justifying comment.
- [ ] No `console.log` in production code.
- [ ] No commented-out code.
- [ ] No hardcoded values that belong in configuration or design tokens.

### 20.7 Documentation requirements

- [ ] API.md, DATABASE.md, or ARCHITECTURE.md is updated if behavior or structure changed.
- [ ] JSDoc comments on non-trivial public functions.
- [ ] Any resolved open question is marked resolved in the relevant document.

### 20.8 Git requirements

- [ ] Commits are small, focused, and follow the format in Â§16.3.
- [ ] The TDD commit pattern (test â†’ implementation â†’ refactor) is visible in the history.
- [ ] The `Co-authored-by` trailer is present on all AI-assisted commits.
- [ ] No sensitive data is present in any commit.

---

## Open Questions

These items affect AGENTS.md rules and must be resolved before the code they govern is implemented.

| # | Question | Source | Current default |
|---|---|---|---|
| **1** | Should JWT be transported via a secure HTTP-only cookie or via an `Authorization: Bearer` header? | API.md Â§21 item 1; ARCHITECTURE.md Â§9.2 | Secure HTTP-only cookie with `HttpOnly`, `SameSite=Strict`, and `Secure` in production (ARCHITECTURE.md Â§9.2 recommendation) |
| **2** | Where do migration files live â€” `backend/src/infrastructure/db/migrations/` (ARCHITECTURE.md Â§6) or `database/migrations/` (DATABASE.md Â§16.1)? | ARCHITECTURE.md Â§6; DATABASE.md Â§16.1 | `backend/src/infrastructure/db/migrations/` per ARCHITECTURE.md Â§6, with the migration runner's input path configured accordingly |
| **3** | What is the exact AI tool name and email for the `Co-authored-by` commit trailer? | PRD.md Â§14.1, Â§17 item 18 | Use the instructions provided in the assessment submission guidelines |

---

*These rules apply to the entire lifecycle of the Event Ticket Booking System assessment. They derive from and must remain consistent with PRD.md, DESIGN.md, ARCHITECTURE.md, DATABASE.md, and API.md. If a rule here conflicts with a source document, the source document takes precedence and this file must be corrected.*

