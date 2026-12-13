# Event Ticket Booking System Architecture

## 1. Purpose and Architectural Principles

This document defines the implementation architecture for the Event Ticket Booking System described in [PRD.md](./PRD.md) and [DESIGN.md](./DESIGN.md).

The architecture is intentionally a modular monolith:

- One frontend application.
- One backend application.
- One PostgreSQL database.
- No microservices, message broker, payment provider, or AI service is required for the MVP.

The architecture must prioritize:

1. Correctness of ticket availability.
2. Secure authentication and authorization.
3. Clear separation of responsibilities.
4. Testability through unit and integration tests.
5. A small dependency footprint suitable for a student assessment.
6. A straightforward path to future scale without premature infrastructure complexity.

## 2. Recommended Tech Stack

### 2.1 Frontend

| Concern | Recommendation | Reason |
|---|---|---|
| Language | TypeScript | Consistent typing across the product and backend contract models |
| UI framework | React | Required by the PRD and appropriate for a responsive SPA |
| Build tool | Vite | Fast local development and simple production builds |
| Styling | Tailwind CSS | Required by the PRD and aligned with the tokenized design system |
| Routing | React Router | Explicit route protection and page-level navigation |
| HTTP client | Native `fetch` wrapped by a small API client | Avoids unnecessary client dependencies |
| Client state | React context and hooks | Sufficient for authentication and local UI state in the MVP |
| Testing | Vitest and React Testing Library | Fast unit/component tests focused on user behavior |

### 2.2 Backend

| Concern | Recommendation | Reason |
|---|---|---|
| Runtime | Node.js LTS | Required technology family and stable production runtime |
| Language | TypeScript | Required by the PRD and supports maintainable domain modules |
| HTTP framework | Express | Explicitly selected by the PRD and simple for a modular monolith |
| Validation | Zod | Centralized runtime validation with TypeScript inference |
| Authentication | JWT with a secure HTTP-only cookie by default | Protects tokens from ordinary browser JavaScript access |
| Password hashing | Argon2id or bcrypt | One-way password storage required by the PRD |
| Database driver | `pg` | Direct PostgreSQL access, explicit transactions, and low overhead |
| Migrations | Versioned SQL migrations | Transparent schema changes and reproducible test/deployment setup |
| Logging | Structured application logger | Request correlation and operational diagnostics |
| Testing | Vitest plus Supertest | Unit tests and HTTP integration tests in TypeScript |

The selected database access approach should keep SQL transaction boundaries visible in the booking and cancellation modules. An ORM is not required for the MVP.

### 2.3 Database

- PostgreSQL.
- `timestamptz` for UTC event and booking timestamps.
- `numeric(12,2)` or an equivalent exact decimal type for INR prices.
- Unique and check constraints for event codes, roles, statuses, prices, and seat counts.
- Row-level locking or atomic conditional updates for booking concurrency.

### 2.4 Why This Architecture

The product has a small number of closely related domains: users, events, and bookings. A modular monolith keeps deployment, testing, and local setup simple while allowing clear domain boundaries. PostgreSQL is the source of truth for availability and transactions, so splitting booking logic into services would add failure modes without providing MVP value.

## 3. Frontend Architecture

### 3.1 Application Structure

The React application should be organized into:

- Route-level pages.
- Reusable design-system components.
- Domain-specific feature components.
- API client functions.
- Authentication and authorization state.
- Shared formatting and validation utilities.

The frontend must follow [DESIGN.md](./DESIGN.md) for tokens, responsive behavior, component states, accessibility, and copy.

### 3.2 Route Model

Recommended routes:

| Route | Access | Purpose |
|---|---|---|
| `/events` | Public | Upcoming event listing, search, and filters |
| `/events/:id` | Public | Event details and booking entry point |
| `/register` | Public | User registration |
| `/login` | Public | User login |
| `/bookings` | Authenticated user | Current user's booking history |
| `/admin/events` | Administrator | Event management |
| `/not-found` | Public | Unknown resource or route |

The frontend may redirect visitors to `/login` or `/register` when they attempt to book. It must not submit a booking request without an authenticated session.

### 3.3 Frontend Responsibilities

The frontend is responsible for:

- Rendering pages and reusable components.
- Managing form input and immediate client-side validation.
- Displaying loading, empty, success, and error states.
- Formatting INR prices and UTC event instants for `Asia/Kolkata` display.
- Maintaining authenticated UI state.
- Hiding or disabling actions that the current role cannot use.
- Handling API responses without treating client state as the source of ticket availability truth.

The frontend is not responsible for:

- Enforcing authorization.
- Deciding whether a booking is ultimately valid.
- Mutating seat counts directly.
- Storing database credentials or JWT signing secrets.

### 3.4 Client Data Handling

Use a small API layer rather than calling `fetch` directly from many components. The API layer should:

- Add credentials according to the selected JWT transport.
- Parse successful responses.
- Normalize errors into a shared client error shape.
- Support request cancellation where useful.
- Avoid caching booking availability for longer than the current view requires.

## 4. Backend Architecture

### 4.1 Modular Monolith Boundaries

The backend should contain these modules:

#### Auth Module

Responsibilities:

- Registration.
- Login.
- Password hashing and verification.
- JWT issuance and verification.
- Authentication context creation.

#### Users Module

Responsibilities:

- User persistence.
- User lookup by ID or email.
- Role retrieval.
- User-safe response mapping.

#### Events Module

Responsibilities:

- Event creation, retrieval, search, update, and deletion.
- Event-code uniqueness.
- Event field validation.
- Public upcoming-event queries.
- Administrator seat additions.
- Availability display data.

#### Bookings Module

Responsibilities:

- Ticket booking.
- Booking price snapshot calculation.
- User booking history.
- Booking cancellation.
- Availability changes within database transactions.

#### Shared Infrastructure

Responsibilities:

- PostgreSQL connection pool.
- SQL transaction helpers.
- Configuration loading.
- Request validation helpers.
- Error types and error mapping.
- Authentication and role middleware.
- Logging and request correlation.

### 4.2 Backend Request Flow

Each request should follow this sequence:

1. Express receives the request.
2. Request correlation and basic logging middleware run.
3. Authentication middleware verifies the JWT when the route is protected.
4. Role middleware checks administrator access where required.
5. Route handler validates path, query, and body input.
6. Controller delegates to a domain service.
7. The domain service performs business rules and repository operations.
8. The repository executes parameterized SQL.
9. The controller maps the result to the API response.
10. Central error middleware handles expected and unexpected failures.

Controllers must remain thin. Business rules must live in services or domain functions so they can be unit tested without HTTP concerns.

### 4.3 Repository Responsibilities

Repositories should:

- Contain parameterized SQL.
- Map database rows to typed domain records.
- Avoid deciding authorization policy.
- Avoid formatting UI-specific messages.
- Accept a transaction client when called within a transaction.

## 5. System Data Flow

### 5.1 Public Event Discovery

1. Visitor opens the events page.
2. Frontend requests `GET /api/events`.
3. Backend validates public query parameters.
4. Events service queries upcoming events using the current database time and UTC event start instants.
5. Backend returns event details, INR prices, and available seats.
6. Frontend displays dates in IST and applies the common availability rule.

### 5.2 Public Search and Filtering

1. Visitor enters search or filter criteria.
2. Frontend sends the criteria to `GET /api/events/search`.
3. Backend validates date and price ranges.
4. Events repository applies parameterized filters.
5. Backend returns matching upcoming events.
6. Frontend preserves filter state while loading and shows the appropriate empty state when there are no matches.

### 5.3 Registration and Login

1. Visitor submits the registration or login form.
2. Frontend sends the request over HTTPS in production.
3. Backend validates the input.
4. Registration hashes the password and inserts a user with the default non-admin role.
5. Login verifies the password and creates a JWT containing the user ID and role.
6. The JWT is returned through the selected secure transport.
7. Frontend updates authenticated navigation and protected route access.

### 5.4 Booking Flow

1. Visitor or authenticated user views an event.
2. If the visitor selects booking, the frontend routes them to authentication before submission.
3. Authenticated user selects a whole-number ticket quantity.
4. Frontend calculates and displays the INR total for immediate feedback.
5. Frontend sends `POST /api/events/:id/book`.
6. Backend authenticates the user and validates the request.
7. Within one database transaction, the backend atomically reserves the requested seats only if the event has not started and enough seats remain.
8. The backend inserts the confirmed booking with the price snapshot.
9. The transaction commits.
10. The API returns the booking and current availability.
11. Frontend displays `Booking confirmed` and updates the relevant view.

### 5.5 Cancellation Flow

1. Authenticated user opens their booking history.
2. Frontend shows cancellation only for eligible confirmed bookings.
3. User submits cancellation.
4. Backend authenticates the user and loads the booking and event within a transaction.
5. Backend locks the relevant event and booking rows.
6. Backend verifies ownership, confirmed status, and that the event start instant has not passed.
7. Backend marks the booking cancelled and restores the exact ticket count.
8. The transaction commits.
9. API returns the updated booking and availability.
10. Frontend displays `Booking cancelled`.

### 5.6 Administrator Event Management

1. Administrator opens the protected admin route.
2. Frontend sends an authenticated request.
3. Backend verifies the JWT role.
4. Events service validates event data or seat count.
5. Repository writes the change using constraints and transactions where required.
6. API returns the updated event or operation result.
7. Frontend updates the event-management view and displays success or error feedback.

## 6. Complete Project Folder Structure

The following structure is the recommended repository layout. It describes responsibilities and is not application code.

```text
event-ticket-booking-system/
â”œâ”€â”€ ARCHITECTURE.md
â”œâ”€â”€ DESIGN.md
â”œâ”€â”€ PRD.md
â”œâ”€â”€ README.md
â”œâ”€â”€ package.json
â”œâ”€â”€ prompts/
â”‚   â””â”€â”€ <complete-ai-session-exports>
â”œâ”€â”€ frontend/
â”‚   â”œâ”€â”€ package.json
â”‚   â”œâ”€â”€ vite.config.ts
â”‚   â”œâ”€â”€ tsconfig.json
â”‚   â”œâ”€â”€ public/
â”‚   â””â”€â”€ src/
â”‚       â”œâ”€â”€ app/
â”‚       â”‚   â”œâ”€â”€ App.tsx
â”‚       â”‚   â”œâ”€â”€ routes.tsx
â”‚       â”‚   â””â”€â”€ providers.tsx
â”‚       â”œâ”€â”€ components/
â”‚       â”‚   â”œâ”€â”€ ui/
â”‚       â”‚   â”œâ”€â”€ layout/
â”‚       â”‚   â””â”€â”€ feedback/
â”‚       â”œâ”€â”€ features/
â”‚       â”‚   â”œâ”€â”€ auth/
â”‚       â”‚   â”œâ”€â”€ events/
â”‚       â”‚   â”œâ”€â”€ bookings/
â”‚       â”‚   â””â”€â”€ admin-events/
â”‚       â”œâ”€â”€ pages/
â”‚       â”‚   â”œâ”€â”€ EventsPage.tsx
â”‚       â”‚   â”œâ”€â”€ EventDetailsPage.tsx
â”‚       â”‚   â”œâ”€â”€ LoginPage.tsx
â”‚       â”‚   â”œâ”€â”€ RegisterPage.tsx
â”‚       â”‚   â”œâ”€â”€ BookingsPage.tsx
â”‚       â”‚   â”œâ”€â”€ AdminEventsPage.tsx
â”‚       â”‚   â””â”€â”€ NotFoundPage.tsx
â”‚       â”œâ”€â”€ lib/
â”‚       â”‚   â”œâ”€â”€ api-client.ts
â”‚       â”‚   â”œâ”€â”€ auth.ts
â”‚       â”‚   â”œâ”€â”€ formatters.ts
â”‚       â”‚   â””â”€â”€ validation.ts
â”‚       â”œâ”€â”€ styles/
â”‚       â”‚   â””â”€â”€ globals.css
â”‚       â””â”€â”€ test/
â”‚           â””â”€â”€ setup.ts
â”œâ”€â”€ backend/
â”‚   â”œâ”€â”€ package.json
â”‚   â”œâ”€â”€ tsconfig.json
â”‚   â”œâ”€â”€ src/
â”‚   â”‚   â”œâ”€â”€ app.ts
â”‚   â”‚   â”œâ”€â”€ server.ts
â”‚   â”‚   â”œâ”€â”€ config/
â”‚   â”‚   â”‚   â”œâ”€â”€ env.ts
â”‚   â”‚   â”‚   â””â”€â”€ constants.ts
â”‚   â”‚   â”œâ”€â”€ infrastructure/
â”‚   â”‚   â”‚   â”œâ”€â”€ db/
â”‚   â”‚   â”‚   â”‚   â”œâ”€â”€ pool.ts
â”‚   â”‚   â”‚   â”‚   â”œâ”€â”€ transaction.ts
â”‚   â”‚   â”‚   â”‚   â””â”€â”€ migrations/
â”‚   â”‚   â”‚   â”œâ”€â”€ logging/
â”‚   â”‚   â”‚   â””â”€â”€ http/
â”‚   â”‚   â”‚       â””â”€â”€ request-context.ts
â”‚   â”‚   â”œâ”€â”€ shared/
â”‚   â”‚   â”‚   â”œâ”€â”€ errors/
â”‚   â”‚   â”‚   â”œâ”€â”€ validation/
â”‚   â”‚   â”‚   â””â”€â”€ types/
â”‚   â”‚   â”œâ”€â”€ middleware/
â”‚   â”‚   â”‚   â”œâ”€â”€ authenticate.ts
â”‚   â”‚   â”‚   â”œâ”€â”€ authorize-admin.ts
â”‚   â”‚   â”‚   â”œâ”€â”€ validate.ts
â”‚   â”‚   â”‚   â””â”€â”€ error-handler.ts
â”‚   â”‚   â””â”€â”€ modules/
â”‚   â”‚       â”œâ”€â”€ auth/
â”‚   â”‚       â”‚   â”œâ”€â”€ auth.routes.ts
â”‚   â”‚       â”‚   â”œâ”€â”€ auth.controller.ts
â”‚   â”‚       â”‚   â”œâ”€â”€ auth.service.ts
â”‚   â”‚       â”‚   â”œâ”€â”€ auth.repository.ts
â”‚   â”‚       â”‚   â””â”€â”€ auth.schemas.ts
â”‚   â”‚       â”œâ”€â”€ users/
â”‚   â”‚       â”‚   â”œâ”€â”€ user.repository.ts
â”‚   â”‚       â”‚   â””â”€â”€ user.types.ts
â”‚   â”‚       â”œâ”€â”€ events/
â”‚   â”‚       â”‚   â”œâ”€â”€ events.routes.ts
â”‚   â”‚       â”‚   â”œâ”€â”€ events.controller.ts
â”‚   â”‚       â”‚   â”œâ”€â”€ events.service.ts
â”‚   â”‚       â”‚   â”œâ”€â”€ events.repository.ts
â”‚   â”‚       â”‚   â”œâ”€â”€ events.schemas.ts
â”‚   â”‚       â”‚   â””â”€â”€ events.types.ts
â”‚   â”‚       â””â”€â”€ bookings/
â”‚   â”‚           â”œâ”€â”€ bookings.routes.ts
â”‚   â”‚           â”œâ”€â”€ bookings.controller.ts
â”‚   â”‚           â”œâ”€â”€ bookings.service.ts
â”‚   â”‚           â”œâ”€â”€ bookings.repository.ts
â”‚   â”‚           â”œâ”€â”€ bookings.schemas.ts
â”‚   â”‚           â””â”€â”€ bookings.types.ts
â”‚   â””â”€â”€ test/
â”‚       â”œâ”€â”€ unit/
â”‚       â”œâ”€â”€ integration/
â”‚       â””â”€â”€ fixtures/
â”œâ”€â”€ database/
â”‚   â”œâ”€â”€ migrations/
â”‚   â””â”€â”€ seed/
â””â”€â”€ docs/
    â””â”€â”€ test-report/
```

The frontend and backend may share a root package workspace if that improves local scripts, but they must remain independently buildable and deployable.

## 7. Database Architecture and Interaction

### 7.1 Database Responsibility

PostgreSQL is the system of record for:

- Users and roles.
- Events and event codes.
- Available ticket counts.
- Bookings and booking status.
- Historical booking prices.
- Event and booking timestamps.

The frontend must never be treated as the authority for seat availability.

### 7.2 Connection Management

- Create one shared PostgreSQL connection pool in the backend infrastructure layer.
- Use one client from the pool for each transaction.
- Release clients in `finally` blocks.
- Set connection timeouts and pool limits through configuration.
- Do not create a new database connection per request.

### 7.3 Transaction Rules

#### Booking

Use one transaction for the seat reservation and booking insert. The preferred operation is an atomic conditional update:

```text
UPDATE events
SET available_seats = available_seats - requested_tickets
WHERE id = event_id
  AND starts_at_utc > current_instant
  AND available_seats >= requested_tickets
RETURNING event fields
```

If no row is returned, the service must determine whether the event is missing, has started, or has insufficient seats, then return the appropriate error without inserting a booking.

After the conditional update succeeds, insert the booking within the same transaction. Roll back both operations on any failure.

#### Cancellation

Use one transaction for cancellation and seat restoration. Lock the event and booking rows, verify the booking owner and status, verify the event has not started, update the booking status, and increment `available_seats` by the booked quantity before committing.

### 7.4 Concurrency Strategy

- Use the database conditional update to prevent two requests from reserving the same seats.
- Keep the booking transaction short.
- Use row-level locks for cancellation.
- Keep a consistent lock order for multi-row transactions to reduce deadlock risk.
- Treat a serialization or deadlock failure as a retryable transaction error where safe.
- Never rely on a frontend availability value as a reservation.

### 7.5 Migrations and Seeding

- Store every schema change as a versioned migration.
- Run migrations before the application starts in a controlled deployment step.
- Keep development/test seed data separate from production data.
- Seed one administrator only through an explicit, non-public mechanism.
- Never commit real credentials or production data to seed files.

## 8. Database Schema and Entity Relationships

### 8.1 Users

| Column | Type | Constraints |
|---|---|---|
| `id` | UUID or BIGINT | Primary key |
| `name` | VARCHAR | Required |
| `email` | VARCHAR | Required, unique, normalized |
| `password_hash` | VARCHAR | Required, never exposed |
| `role` | ENUM or VARCHAR | `user` or `admin` |
| `created_at` | TIMESTAMPTZ | Required, UTC |
| `updated_at` | TIMESTAMPTZ | Required, UTC |

### 8.2 Events

| Column | Type | Constraints |
|---|---|---|
| `id` | UUID or BIGINT | Primary key |
| `event_code` | VARCHAR | Required, unique |
| `name` | VARCHAR | Required |
| `venue` | VARCHAR | Required |
| `category` | VARCHAR | Required |
| `starts_at_utc` | TIMESTAMPTZ | Required |
| `ticket_price_inr` | NUMERIC(12,2) | Required, non-negative |
| `available_seats` | INTEGER | Required, non-negative |
| `created_at` | TIMESTAMPTZ | Required, UTC |
| `updated_at` | TIMESTAMPTZ | Required, UTC |

`available_seats` is the authoritative remaining capacity required by the PRD. The `POST /api/events/:id/add-seats` operation increments this value. A separate total-capacity column is not required for the MVP because the PRD only requires current available seats and adding seats.

### 8.3 Bookings

| Column | Type | Constraints |
|---|---|---|
| `id` | UUID or BIGINT | Primary key |
| `user_id` | UUID or BIGINT | Foreign key to `users.id` |
| `event_id` | UUID or BIGINT | Foreign key to `events.id` |
| `ticket_count` | INTEGER | Required, at least 1 |
| `unit_price_inr` | NUMERIC(12,2) | Required, non-negative snapshot |
| `total_price_inr` | NUMERIC(12,2) | Required, exact snapshot |
| `booked_at` | TIMESTAMPTZ | Required, UTC |
| `status` | ENUM or VARCHAR | `confirmed` or `cancelled` |
| `cancelled_at` | TIMESTAMPTZ | Nullable, UTC |

### 8.4 Relationships

```text
users 1 â”€â”€â”€â”€â”€â”€â”€â”€< bookings >â”€â”€â”€â”€â”€â”€â”€â”€ 1 events
```

- One user can have many bookings.
- One event can have many bookings.
- Each booking belongs to one user and one event.
- A booking must not be physically deleted during normal cancellation.

### 8.5 Required Constraints and Indexes

Constraints:

- Unique index on `users.email`.
- Unique index on `events.event_code`.
- Check constraint on `events.ticket_price_inr >= 0`.
- Check constraint on `events.available_seats >= 0`.
- Check constraint on `bookings.ticket_count >= 1`.
- Check constraint on `bookings.total_price_inr = unit_price_inr * ticket_count` where supported, or enforce through the service and tests.
- Foreign keys from bookings to users and events.
- Valid role and booking-status values.

Indexes:

- `events.starts_at_utc` for upcoming-event queries.
- `events.category` and `events.venue` for filters.
- `events.ticket_price_inr` for price-range filters.
- `bookings.user_id` for booking history.
- `bookings.event_id` for event-related operations.

## 9. Authentication and Authorization

### 9.1 Authentication Model

- Registration creates a normal `user` account.
- Administrator role assignment is controlled outside public registration.
- Login verifies the password hash and issues a signed JWT.
- The JWT contains only the minimum identity claims needed by the backend, such as user ID, role, issued-at time, and expiration.
- The backend verifies signature, expiration, and required claims on every protected request.

### 9.2 Token Transport

Selected implementation: store the JWT in the HTTP-only `token` cookie scoped to `/api`, with `SameSite=Strict` and `Secure` in production. Bearer headers are not accepted. Logout expires the cookie; no token blocklist or refresh token is used.



### 9.3 Authorization Matrix

| Capability | Visitor | Registered user | Administrator |
|---|---:|---:|---:|
| Browse upcoming events | Yes | Yes | Yes |
| Search and filter events | Yes | Yes | Yes |
| View event details | Yes | Yes | Yes |
| Register | Yes | No | No |
| Log in | Yes | Yes | Yes |
| Book tickets | No | Yes | Yes |
| View own bookings | No | Yes | Yes |
| Cancel own bookings | No | Yes | Yes |
| Create events | No | No | Yes |
| Update events | No | No | Yes |
| Delete events | No | No | Yes |
| Add seats | No | No | Yes |

The backend is authoritative for this matrix. Frontend route guards and hidden controls are usability features, not security boundaries.

### 9.4 Authorization Middleware

- `authenticate` verifies the JWT and attaches a minimal authenticated principal to the request.
- `requireAdmin` checks the principal role for event administration routes.
- Booking cancellation additionally checks booking ownership inside the transaction, not only in middleware.

## 10. REST API Architecture and Endpoint Organization

### 10.1 Route Organization

Routes should be grouped by domain:

- `/api/auth/*`
- `/api/events/*`
- `/api/bookings/*`

Route modules should register controllers and middleware but should not contain SQL or multi-step business logic.

### 10.2 Endpoint Contract

| Method | Endpoint | Access | Responsibility |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create a normal user account |
| POST | `/api/auth/login` | Public | Authenticate and issue JWT |
| GET | `/api/events` | Public | List upcoming events |
| GET | `/api/events/search` | Public | Search and filter upcoming events |
| POST | `/api/events` | Admin | Create an event |
| PUT | `/api/events/:id` | Admin | Update event details |
| DELETE | `/api/events/:id` | Admin | Delete an event according to approved deletion policy |
| POST | `/api/events/:id/book` | Authenticated | Create a transaction-safe booking |
| POST | `/api/events/:id/add-seats` | Admin | Increase available seats |
| GET | `/api/bookings/me` | Authenticated | List the current user's bookings |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel and restore seats transactionally |

### 10.3 Request and Response Rules

- Validate route parameters, query parameters, and request bodies at the API boundary.
- Use ISO 8601 UTC values in API payloads for event and booking timestamps.
- Format INR for display in the frontend; the API should return exact numeric price values and currency metadata where useful.
- Use appropriate HTTP status codes.
- Return a stable error code and human-readable message.
- Do not return passwords, password hashes, JWT signing secrets, or database details.
- Do not expose stack traces in production responses.

Recommended response shape:

```text
Success: { data: ..., meta?: ... }
Error:   { error: { code, message, details?, requestId } }
```

This response envelope is an architectural recommendation and remains subject to the API-format open question in the PRD.

## 11. External Services and Integrations

### 11.1 Required Services

- PostgreSQL is the only required external runtime dependency.
- The frontend communicates with the backend through REST over HTTPS in production.

### 11.2 Explicitly Not Required for MVP

- Payment provider.
- Refund provider.
- Email or SMS provider.
- External event catalog.
- Calendar integration.
- Analytics platform.
- Real-time WebSocket service.
- Message broker.
- AI provider.

The optional live deployment may use a hosting provider, but hosting choice must not introduce product behavior or payment scope.

## 12. AI Architecture

AI is not required at runtime for this product.

The application must not call an AI service for event discovery, booking decisions, pricing, authentication, availability, or cancellation. Those behaviors must remain deterministic and controlled by the backend and database.

AI tools may be used during development according to the assessment's AI usage policy. Development-time AI usage must be documented in `README.md`, and complete prompt histories must be stored in `prompts/` as required by the PRD.

## 13. Environment Variables and Configuration

### 13.1 Backend Variables

| Variable | Required | Purpose |
|---|---|---|
| `NODE_ENV` | Yes | `development`, `test`, or `production` |
| `PORT` | Yes | Backend HTTP port |
| `DATABASE_URL` | Yes | PostgreSQL connection URL |
| `JWT_SECRET` | Yes | Secret used to sign and verify JWTs |
| `JWT_EXPIRES_IN` | Yes | Token lifetime |
| `CORS_ORIGIN` | Yes | Allowed frontend origin(s) |
| `LOG_LEVEL` | No | Logging verbosity |
| `APP_TIMEZONE` | Yes | `Asia/Kolkata` for display-related configuration |
| `APP_CURRENCY` | Yes | `INR` |
| `COOKIE_SECURE` | Production | Secure cookie behavior |

Rules:

- Validate required variables at startup.
- Fail fast with a safe configuration error if required variables are absent.
- Keep secrets only in environment or secret-management systems.
- Never expose `DATABASE_URL` or `JWT_SECRET` to the frontend.
- Do not use a frontend environment variable as a secret.

### 13.2 Frontend Variables

| Variable | Required | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | Public backend API base URL |
| `VITE_APP_CURRENCY` | No | Display constant, default `INR` |
| `VITE_APP_TIMEZONE` | No | Display constant, default `Asia/Kolkata` |

Frontend variables are public build-time configuration. They must never contain credentials, signing keys, or database access.

### 13.3 Configuration Ownership

- Backend owns authorization, transaction, time-comparison, and currency interpretation rules.
- Frontend owns presentation formatting using the values supplied by the backend and the approved display defaults.
- The database stores UTC instants and exact monetary values; it does not store localized display strings.

## 14. Error Handling and Logging

### 14.1 Error Categories

Use stable application error codes for at least:

- `VALIDATION_ERROR`
- `AUTHENTICATION_REQUIRED`
- `INVALID_CREDENTIALS`
- `FORBIDDEN`
- `RESOURCE_NOT_FOUND`
- `DUPLICATE_EVENT_CODE`
- `INSUFFICIENT_SEATS`
- `EVENT_ALREADY_STARTED`
- `BOOKING_ALREADY_CANCELLED`
- `BOOKING_OWNER_REQUIRED`
- `CONFLICT`
- `DATABASE_ERROR`
- `INTERNAL_ERROR`

### 14.2 HTTP Mapping

Recommended mappings:

- `400` for malformed or invalid input.
- `401` for missing or invalid authentication.
- `403` for authenticated users without permission.
- `404` for missing events or bookings.
- `409` for uniqueness conflicts, availability conflicts, and invalid state transitions.
- `500` for unexpected server failures.

The API must not reveal whether a login email exists through unnecessarily specific authentication errors.

### 14.3 Central Error Middleware

All controllers should delegate failures to one error middleware that:

- Maps known domain errors to stable responses.
- Logs unexpected failures.
- Adds a request ID to the response.
- Omits stack traces in production.
- Preserves the original transaction rollback behavior.

### 14.4 Logging

Log structured records containing:

- Timestamp in UTC.
- Request ID.
- HTTP method and route.
- Response status.
- Duration.
- Authenticated user ID where safe.
- Domain operation name.
- Error code for failures.

Never log:

- Passwords or password hashes.
- JWTs.
- Database URLs.
- Full request credentials.
- Sensitive personal data beyond what is operationally necessary.

## 15. Security Boundaries and Best Practices

### 15.1 Trust Boundaries

```text
Browser
  -> HTTPS/API boundary
Express application
  -> database boundary
PostgreSQL
```

The browser is untrusted. All request values, role claims, event IDs, ticket quantities, and timestamps must be validated by the backend.

### 15.2 Required Controls

- Use HTTPS in production.
- Hash passwords with a modern one-way algorithm.
- Sign JWTs with a strong secret stored outside source control.
- Use short-lived access tokens appropriate to the selected session model.
- Use secure, HTTP-only, same-site cookies for JWT transport; `COOKIE_SECURE` must be true in production.
- Validate and normalize email addresses.
- Use parameterized SQL.
- Apply request-size limits and basic rate limits to authentication endpoints.
- Configure CORS to allow only approved origins.
- Use secure HTTP headers.
- Do not trust client-supplied prices, roles, availability, or event start times.
- Enforce authorization on every protected route.
- Enforce ownership checks inside the cancellation transaction.
- Keep administrative role assignment out of public registration.
- Use database constraints as a second line of defense after application validation.

### 15.3 Booking-Specific Security

- The request ticket quantity is validated as a positive integer.
- The database performs the authoritative availability check.
- The event start instant is read from the database.
- Booking price is read from the event in the transaction and snapshotted into the booking.
- Cancellation cannot be performed by changing a booking ID in the client.

## 16. Testing Strategy

### 16.1 TDD Workflow

Implement critical behavior using Red-Green-Refactor:

1. Write a failing test for one business rule.
2. Implement the smallest behavior that passes.
3. Refactor without changing externally observable behavior.
4. Commit frequently with descriptive messages.

### 16.2 Unit Tests

Unit-test pure or isolated logic including:

- Registration validation.
- Login validation.
- Role checks.
- Event validation.
- Search-filter parsing.
- INR display formatting.
- UTC-to-IST display formatting.
- Limited-availability threshold.
- Booking total calculation.
- Booking eligibility decisions.
- Cancellation eligibility decisions.
- Error mapping.

### 16.3 Backend Integration Tests

Run against a real PostgreSQL test database or isolated PostgreSQL container. Cover:

- Registration and duplicate identity behavior.
- Login and JWT-protected routes.
- Public event listing and search.
- Administrator event operations.
- Duplicate event codes.
- Valid booking.
- Insufficient seats.
- Started event booking rejection.
- Seat count unchanged after rejected booking.
- Booking price snapshot.
- User booking isolation.
- Owner-only cancellation.
- Cancellation after event start.
- Duplicate cancellation.
- Seat restoration.
- Concurrent booking attempts.
- Transaction rollback behavior.

### 16.4 Frontend Tests

Use behavior-oriented component tests for:

- Public event browsing.
- Search and filters.
- Login and registration states.
- Visitor booking authentication gate.
- Booking quantity validation and total display.
- Sold-out and limited-availability states.
- Booking success and error states.
- Booking history and cancellation states.
- Administrator-only navigation and controls.
- Responsive action visibility where practical.

### 16.5 Test Data and Isolation

- Use deterministic fixtures.
- Reset database state between integration tests.
- Do not use production credentials.
- Use fixed UTC instants in time-sensitive tests.
- Test boundary values: 0 seats, 1 seat, 10 seats, 11 seats, exact availability, and one ticket over availability.

## 17. Deployment Architecture

### 17.1 MVP Deployment

The MVP may be deployed as three logical components:

```text
User browser
    |
    v
Static React frontend
    |
    v
Node.js/Express backend
    |
    v
Managed PostgreSQL database
```

The frontend and backend may be hosted on separate platforms, provided CORS, HTTPS, and environment configuration are set correctly. A single host with a reverse proxy is also acceptable for a small deployment.

### 17.2 Deployment Responsibilities

#### Frontend

- Build the React application.
- Serve static assets over HTTPS.
- Set the public API base URL.
- Do not contain backend secrets.

#### Backend

- Run database migrations before serving traffic.
- Validate production configuration at startup.
- Serve the REST API over HTTPS or behind an HTTPS reverse proxy.
- Expose health information without exposing secrets.

#### Database

- Use managed or securely hosted PostgreSQL.
- Restrict network access to the backend.
- Enable backups appropriate to the environment.
- Apply migrations through a controlled release step.

### 17.3 Local Development

Local development should provide:

- A PostgreSQL instance through a local installation or Docker Compose.
- Separate frontend and backend development servers.
- Environment files based on documented examples.
- Database migrations and non-production seed data.

No production credentials or real user data may be used locally.

## 18. MVP Scope and Future Scalability

### 18.1 Mandatory MVP Architecture

The MVP includes:

- React and Tailwind frontend.
- Node.js, TypeScript, and Express backend.
- PostgreSQL persistence.
- JWT authentication and role-based authorization.
- Public event browsing and search.
- Authenticated booking and booking history.
- Owner-only cancellation.
- Administrator event and seat management.
- Transaction-safe booking and cancellation.
- INR pricing and UTC/IST time handling.
- Unit and integration tests.

### 18.2 Explicitly Out of Scope

The architecture must not include:

- Payment integration.
- Refund processing.
- Email or SMS notification infrastructure.
- Assigned seating or seat maps.
- Event recommendations.
- AI runtime services.
- Microservices.
- Message queues.
- Real-time WebSocket infrastructure.
- Analytics pipelines.

### 18.3 Future Scaling Options

If demand grows, the modular monolith can evolve incrementally:

- Add a read cache for public event queries.
- Add pagination and query optimization.
- Add a dedicated search index only when PostgreSQL search is insufficient.
- Add a background job system for notifications if that scope is approved.
- Add read replicas for high-volume event browsing.
- Extract booking or event modules only when operational boundaries justify the complexity.
- Add WebSockets for live availability only if real-time behavior becomes an approved requirement.

These enhancements must preserve PostgreSQL transaction authority for booking and cancellation.

## 19. Open Questions

Authentication decisions are resolved below. The remaining technical decisions are still open because they are not fully specified by the PRD or DESIGN.md:

1. **Resolved:** JWT transport uses the HTTP-only `token` cookie; bearer headers are not supported.
2. **Resolved:** Use `JWT_EXPIRES_IN` (7d MVP default); no refresh token.
3. **Resolved:** Password hashing uses Argon2id.
4. What exact API response envelope and error payload should be finalized?
5. Which migration runner should execute the versioned SQL migrations?
6. Should the frontend and backend use one workspace package configuration or separate package configurations?
7. Which hosting provider, if any, will be used for the optional live deployment?
8. What production backup and recovery objectives are required beyond the MVP assessment?
9. Should administrator deletion of events with confirmed bookings be rejected, or should a separate approved business policy define the behavior?

Until these decisions are approved, the recommendations in this document are the implementation defaults and must not expand product scope.





