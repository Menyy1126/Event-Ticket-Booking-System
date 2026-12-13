# API Design Document

## Event Ticket Booking System

**Status:** Design baseline  
**Source of truth:** PRD.md, ARCHITECTURE.md, DATABASE.md  
**API style:** RESTful HTTP over HTTPS

---

## Table of Contents

1. [API Overview and Design Principles](#1-api-overview-and-design-principles)
2. [API Base URL and Versioning](#2-api-base-url-and-versioning)
3. [Authentication and Authorization](#3-authentication-and-authorization)
4. [User Roles and Permissions](#4-user-roles-and-permissions)
5. [Complete API Endpoint Catalogue](#5-complete-api-endpoint-catalogue)
6. [HTTP Methods and Endpoint Purposes](#6-http-methods-and-endpoint-purposes)
7. [Request Parameters and Request Body Schemas](#7-request-parameters-and-request-body-schemas)
8. [Response Formats and Status Codes](#8-response-formats-and-status-codes)
9. [Validation Rules](#9-validation-rules)
10. [Error Response Convention](#10-error-response-convention)
11. [Event Search, Filtering, and Pagination](#11-event-search-filtering-and-pagination)
12. [Booking and Cancellation API Flows](#12-booking-and-cancellation-api-flows)
13. [Admin Event Management APIs](#13-admin-event-management-apis)
14. [External APIs and Integrations](#14-external-apis-and-integrations)
15. [Webhooks and Signature Verification](#15-webhooks-and-signature-verification)
16. [Rate Limiting and Abuse Prevention](#16-rate-limiting-and-abuse-prevention)
17. [Required Environment Variables](#17-required-environment-variables)
18. [Data Privacy and Sensitive Information](#18-data-privacy-and-sensitive-information)
19. [Failure Handling and Transaction Safety](#19-failure-handling-and-transaction-safety)
20. [API Testing Requirements](#20-api-testing-requirements)
21. [Open Questions and Technical Decisions](#21-open-questions-and-technical-decisions)

---

## 1. API Overview and Design Principles

### 1.1 Purpose

This document defines the complete API contract between the React frontend and the Node.js/Express backend of the Event Ticket Booking System. It is the implementation reference for every request and response shape, every access control rule, and every server-side validation.

### 1.2 Technology foundation

- **Runtime:** Node.js LTS
- **Language:** TypeScript
- **Framework:** Express
- **Validation:** Zod (runtime schema validation with TypeScript inference)
- **Authentication:** JWT, transported via secure HTTP-only cookie (default) or `Authorization: Bearer` header (open question â€” see Â§21)
- **Database:** PostgreSQL accessed via the `pg` driver with parameterized SQL
- **API style:** RESTful HTTP with JSON request and response bodies

### 1.3 Design principles

**Single source of truth for availability.** The backend reads seat counts directly from the database inside a transaction. The frontend never supplies availability, prices, or roles, and the backend never trusts those values if they appear in a request body.

**Thin controllers, rich services.** Route handlers validate inputs and delegate to domain services. Business rules â€” availability checks, ownership verification, price snapshots â€” live in services, not controllers.

**Explicit authorization at every protected route.** Every endpoint that requires authentication or a specific role declares that requirement in its definition below and enforces it in middleware before the controller executes.

**Consistent response envelope.** Every response â€” success or error â€” follows the same outer shape. The frontend can always find the payload or the error at a predictable path.

**UTC instants in the API, IST display in the frontend.** All date/time fields in request and response bodies use ISO 8601 UTC strings (e.g. `"2026-08-15T14:00:00.000Z"`). The frontend converts to IST (`Asia/Kolkata`, UTC+5:30) for display. The backend compares event start times against `NOW()` using the database clock.

**Exact decimal prices.** All monetary values are returned as strings in the form `"1500.00"` to prevent JSON number precision loss. The frontend parses and formats them as INR using the `â‚¹` symbol and Indian digit grouping (`â‚¹1,500.00`). See Â§8.4.

---

## 2. API Base URL and Versioning

### 2.1 Base URL

| Environment | Base URL |
|---|---|
| Local development | `http://localhost:4000/api` |
| Production | `https://<domain>/api` |

The frontend reads the base URL from the `VITE_API_BASE_URL` environment variable.

### 2.2 Versioning

The MVP does not use a URL version prefix (e.g. `/api/v1`). All routes are under `/api` directly:

```
/api/auth/*
/api/events/*
/api/bookings/*
```

**Rationale:** The PRD specifies the exact endpoint paths without a version prefix (PRD Â§10.1). Introducing `/v1` now without a PRD requirement would add path churn. If a breaking change requires versioning in the future, the `/api/v1` prefix can be introduced at that point. This is recorded in Open Questions Â§21.

### 2.3 Content type

All request bodies must be `Content-Type: application/json`. All responses are `Content-Type: application/json`.

---

## 3. Authentication and Authorization

### 3.1 Registration and login

- `POST /api/auth/register` creates a new account with the default `'user'` role.
- `POST /api/auth/login` verifies credentials and issues a JWT.
- Administrator accounts are provisioned outside public registration (PRD Â§17 item 5).

### 3.2 JWT structure

The JWT payload contains only the minimum claims needed by the backend:

```json
{
  "sub": "<user UUID>",
  "role": "user" | "admin",
  "iat": 1234567890,
  "exp": 1234571490
}
```

**`sub`** â€” the user's UUID from `users.id`.  
**`role`** â€” the user's current role; read from the database at login time, embedded in the token.  
**`iat`** â€” issued-at timestamp (Unix seconds).  
**`exp`** â€” expiration timestamp (Unix seconds). Value controlled by `JWT_EXPIRES_IN`.

The JWT does not contain the user's email, name, password hash, or any other personal data beyond what is needed for authorization.

### 3.3 Token transport

**Selected transport:** Secure, HTTP-only, same-site cookie. The API does not accept bearer tokens.

```
Set-Cookie: token=<jwt>; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=<seconds>
```

The frontend does not need to read or store the cookie. The browser sends it automatically with every request to the same origin.

Bearer token transport is not supported.

This choice is resolved: the endpoint definitions use the HTTP-only `token` cookie. Its path is `/api`, its SameSite mode is `Strict`, and production sets `Secure`.

### 3.4 Logout

`POST /api/auth/logout` expires the `token` cookie using the same path and security attributes as login and returns `204 No Content`. A copied JWT remains valid until expiration; there is no server-side token blocklist or refresh token.

### 3.5 Current user

`GET /api/auth/me` requires a valid `token` cookie. It verifies the JWT, then loads the user identified by the verified `sub` claim from PostgreSQL and returns only the user's `id`, `email`, and current `role`. The request cannot supply or override the identity or role. Missing, invalid, or expired cookies, and tokens for users that no longer exist, return `401 Unauthorized`.

### 3.6 Token verification middleware

The `authenticate` middleware:

1. Extracts the token from the HTTP-only `token` cookie.
2. Verifies the JWT signature using `JWT_SECRET`.
3. Checks the `exp` claim.
4. Attaches `{ userId: sub, role }` to `req.user`.
5. Returns `401 Unauthorized` if the token is missing, invalid, or expired.

The `requireAdmin` middleware:

1. Requires `authenticate` to have already run.
2. Checks `req.user.role === 'admin'`.
3. Returns `403 Forbidden` if the role is not `'admin'`.

### 3.7 Authorization rules (summary)

| Check | Enforced by |
|---|---|
| Token present and valid | `authenticate` middleware |
| Role is `'admin'` | `requireAdmin` middleware |
| Booking owner matches authenticated user | Service layer, inside the cancellation transaction |
| User ID on booking insert | Service layer reads from `req.user.userId`, never from the request body |
| Event price on booking insert | Service layer reads from the database `RETURNING` clause, never from the request body |

---

## 4. User Roles and Permissions

### 4.1 Role definitions

| Role | Stored value | Assigned by |
|---|---|---|
| Visitor (unauthenticated) | No token | Default for any request without a valid JWT |
| Registered user | `'user'` | Set at registration; default for all new accounts |
| Administrator | `'admin'` | Set outside public registration (seed or direct DB assignment) |

### 4.2 Authorization matrix

| Capability | Visitor | User | Admin |
|---|:---:|:---:|:---:|
| `GET /api/events` | âœ“ | âœ“ | âœ“ |
| `GET /api/events/search` | âœ“ | âœ“ | âœ“ |
| `GET /api/events/:id` | âœ“ | âœ“ | âœ“ |
| `POST /api/auth/register` | âœ“ | â€” | â€” |
| `POST /api/auth/login` | âœ“ | âœ“ | âœ“ |
| `GET /api/auth/me` | â€” | âœ“ | âœ“ |
| `POST /api/events/:id/book` | â€” | âœ“ | âœ“ |
| `GET /api/bookings/me` | â€” | âœ“ | âœ“ |
| `POST /api/bookings/:id/cancel` | â€” | âœ“ (own) | âœ“ (own) |
| `POST /api/events` | â€” | â€” | âœ“ |
| `PUT /api/events/:id` | â€” | â€” | âœ“ |
| `DELETE /api/events/:id` | â€” | â€” | âœ“ |
| `POST /api/events/:id/add-seats` | â€” | â€” | âœ“ |

The backend enforces this matrix on every request. Frontend route guards and hidden controls are convenience features, not security boundaries (PRD Â§4.3, ARCHITECTURE.md Â§9.3).

---

## 5. Complete API Endpoint Catalogue

| # | Method | Path | Access | Purpose |
|---|---|---|---|---|
| 1 | `POST` | `/api/auth/register` | Public | Create a new user account |
| 2 | `POST` | `/api/auth/login` | Public | Authenticate and issue JWT |
| 3 | `POST` | `/api/auth/logout` | Public | Expire the current authentication cookie |
| 4 | `GET` | `/api/auth/me` | Authenticated | Return the current user's identity and role |
| 5 | `GET` | `/api/events` | Public | List upcoming events |
| 6 | `GET` | `/api/events/search` | Public | Search and filter upcoming events |
| 7 | `GET` | `/api/events/:id` | Public | Get a single event's details |
| 8 | `POST` | `/api/events` | Admin | Create an event |
| 9 | `PUT` | `/api/events/:id` | Admin | Update an event |
| 10 | `DELETE` | `/api/events/:id` | Admin | Delete an event |
| 11 | `POST` | `/api/events/:id/add-seats` | Admin | Add seats to an event |
| 12 | `POST` | `/api/events/:id/book` | Authenticated | Book tickets for an event |
| 13 | `GET` | `/api/bookings/me` | Authenticated | List the current user's bookings |
| 14 | `POST` | `/api/bookings/:id/cancel` | Authenticated (booking owner) | Cancel a booking |

> **Note on `GET /api/events/:id`:** PRD Â§10.1 does not list this endpoint explicitly in its summary table but PRD Â§8.4 describes an Event Details and Booking View that requires fetching a single event. ARCHITECTURE.md Â§10.2 also implies per-event fetching. This endpoint is added as a required implementation detail. It is documented in Â§21 Open Questions item 3.

---

## 6. HTTP Methods and Endpoint Purposes

| Method | Semantic | Used for |
|---|---|---|
| `GET` | Read; no side effects | Event listing, search, event detail, booking history |
| `POST` | Create or action | Registration, login, event creation, booking, seat addition, cancellation |
| `PUT` | Full replacement update | Event update |
| `DELETE` | Remove | Event deletion |

`PATCH` is not used. Event updates use `PUT` for simplicity in the MVP. If partial updates become useful, `PATCH` can be added later.

---

## 7. Request Parameters and Request Body Schemas

Schema notation: required fields are marked `(required)`. Types follow TypeScript conventions. All string fields are trimmed of leading and trailing whitespace by the validation layer.

---

### 7.1 `POST /api/auth/register`

**Access:** Public  
**Purpose:** Create a new user account with the default `'user'` role.

**Request body:**

```json
{
  "name":     "Priya Sharma",
  "email":    "priya@example.com",
  "password": "securePassword123"
}
```

| Field | Type | Required | Constraints |
|---|---|---|---|
| `name` | `string` | Yes | 1â€“255 characters after trimming |
| `email` | `string` | Yes | Valid email format; normalized to lowercase before storage |
| `password` | `string` | Yes | Minimum 8 characters (see Open Questions Â§21 item 4 for full policy) |

**What the backend does:**
1. Validates all fields.
2. Checks that no existing user has the same normalized email.
3. Hashes the password with Argon2id or bcrypt.
4. Inserts the user record with `role = 'user'`.
5. Returns the created user (without `password_hash`).

---

### 7.2 `POST /api/auth/login`

**Access:** Public  
**Purpose:** Authenticate credentials and issue a JWT.

**Request body:**

```json
{
  "email":    "priya@example.com",
  "password": "securePassword123"
}
```

| Field | Type | Required | Constraints |
|---|---|---|---|
| `email` | `string` | Yes | Valid email format; normalized to lowercase |
| `password` | `string` | Yes | Non-empty |

**What the backend does:**
1. Normalizes the email and looks up the user.
2. Verifies the submitted password against `password_hash`.
3. Issues a signed JWT containing `sub`, `role`, `iat`, and `exp`; `JWT_EXPIRES_IN` defaults to `7d` and no refresh token is issued.
4. Sets the signed JWT in the HTTP-only cookie; no token is returned in the body.

**Security note:** The error response must not reveal whether the email exists. Both "email not found" and "wrong password" return `401` with `INVALID_CREDENTIALS`.

---

### 7.3 `GET /api/events`

**Access:** Public  
**Purpose:** Return a list of upcoming events (events whose `starts_at_utc` is after `NOW()`).

**Query parameters:** None required. See Â§11 for optional search/filter parameters.

**What the backend does:**
1. Queries events where `starts_at_utc > NOW()`.
2. Orders by `starts_at_utc ASC` by default.
3. Returns the event list.

---

### 7.4 `GET /api/events/search`

**Access:** Public  
**Purpose:** Search and filter upcoming events by one or more criteria.

**Query parameters:**

| Parameter | Type | Description |
|---|---|---|
| `name` | `string` | Partial match on event name (case-insensitive) |
| `venue` | `string` | Partial match on venue (case-insensitive) |
| `category` | `string` | Exact match on category |
| `dateFrom` | `string` (ISO 8601 UTC) | Only events starting on or after this instant |
| `dateTo` | `string` (ISO 8601 UTC) | Only events starting on or before this instant |
| `priceMin` | `string` (decimal) | Only events with `ticket_price_inr >= priceMin` |
| `priceMax` | `string` (decimal) | Only events with `ticket_price_inr <= priceMax` |
| `page` | `integer` | Page number for pagination (default: `1`) |
| `limit` | `integer` | Results per page (default: `20`, max: `100`) |

All filters are optional. All active filters are combined with `AND`. Results are always restricted to upcoming events (`starts_at_utc > NOW()`).

---

### 7.5 `GET /api/events/:id`

**Access:** Public  
**Purpose:** Return the full details of a single event.

**Path parameters:**

| Parameter | Type | Required | Constraints |
|---|---|---|---|
| `id` | `string` (UUID) | Yes | Must be a valid UUID |

**What the backend does:**
1. Validates `id` is a UUID.
2. Queries `events` by primary key.
3. Returns `404` with `RESOURCE_NOT_FOUND` if not found.

---

### 7.6 `POST /api/events`

**Access:** Administrator  
**Purpose:** Create a new event.

**Request body:**

```json
{
  "eventCode":       "CONCERT-2026-001",
  "name":            "Summer Rock Festival",
  "venue":           "MMRDA Grounds, Mumbai",
  "category":        "concert",
  "startsAtUtc":     "2026-08-15T14:00:00.000Z",
  "ticketPriceInr":  "1500.00",
  "availableSeats":  500
}
```

| Field | Type | Required | Constraints |
|---|---|---|---|
| `eventCode` | `string` | Yes | 1â€“100 characters; must be unique across all events |
| `name` | `string` | Yes | 1â€“255 characters |
| `venue` | `string` | Yes | 1â€“255 characters |
| `category` | `string` | Yes | One of `'concert'`, `'conference'`, `'sports'`, `'theatre'` |
| `startsAtUtc` | `string` | Yes | Valid ISO 8601 UTC datetime string |
| `ticketPriceInr` | `string` | Yes | Valid decimal; `>= 0`; parsed as `NUMERIC(12,2)` |
| `availableSeats` | `integer` | Yes | Whole number; `>= 0` |

**Why `ticketPriceInr` is a string in the request body:** Sending monetary values as JSON numbers risks precision loss. Accepting a string and parsing it as `NUMERIC(12,2)` on the server avoids this. The validation layer must reject values that do not match a valid decimal pattern.

---

### 7.7 `PUT /api/events/:id`

**Access:** Administrator  
**Purpose:** Replace an event's details. All fields must be supplied.

**Path parameters:**

| Parameter | Type | Required | Constraints |
|---|---|---|---|
| `id` | `string` (UUID) | Yes | Must be a valid UUID |

**Request body:** Same shape and constraints as `POST /api/events` (Â§7.6).

**Additional rule:** If `eventCode` is changed to a value already used by a different event, the update must be rejected with `DUPLICATE_EVENT_CODE`.

---

### 7.8 `DELETE /api/events/:id`

**Access:** Administrator  
**Purpose:** Delete an event.

**Path parameters:**

| Parameter | Type | Required | Constraints |
|---|---|---|---|
| `id` | `string` (UUID) | Yes | Must be a valid UUID |

**Request body:** None.

**Behavior when booking records exist:** The backend returns `409 Conflict` with `CONFLICT` whenever any booking row references the event, regardless of whether the booking status is `confirmed` or `cancelled`. The `bookings.event_id` foreign key uses `ON DELETE RESTRICT`, so the event can be deleted only when no booking records reference it. If no event exists for the supplied ID, the API returns `404 RESOURCE_NOT_FOUND`.

---

### 7.9 `POST /api/events/:id/add-seats`

**Access:** Administrator  
**Purpose:** Increase `available_seats` on an event by the given count.

**Path parameters:**

| Parameter | Type | Required | Constraints |
|---|---|---|---|
| `id` | `string` (UUID) | Yes | Must be a valid UUID |

**Request body:**

```json
{
  "seats": 50
}
```

| Field | Type | Required | Constraints |
|---|---|---|---|
| `seats` | `integer` | Yes | Whole number; `>= 1` |

**What the backend does:**
1. Validates the event exists.
2. Validates `seats >= 1`.
3. Executes `UPDATE events SET available_seats = available_seats + $seats WHERE id = $id RETURNING *`.
4. Returns the updated event.

---

### 7.10 `POST /api/events/:id/book`

**Access:** Authenticated user or administrator  
**Purpose:** Book one or more tickets for an event.

**Path parameters:**

| Parameter | Type | Required | Constraints |
|---|---|---|---|
| `id` | `string` (UUID) | Yes | Must be a valid UUID |

**Request body:**

```json
{
  "tickets": 2
}
```

| Field | Type | Required | Constraints |
|---|---|---|---|
| `tickets` | `integer` | Yes | Whole number; `>= 1` and no greater than the maximum PostgreSQL `INTEGER` value (`2,147,483,647`) |

**What the backend does (inside a transaction):**

1. Validates `tickets >= 1` (integer).
2. Executes the atomic conditional update:
   ```sql
   UPDATE events
   SET available_seats = available_seats - $tickets,
       updated_at      = now()
   WHERE id = $event_id
     AND starts_at_utc > now()
     AND available_seats >= $tickets
   RETURNING id, available_seats, ticket_price_inr, starts_at_utc
   ```
3. If 0 rows returned: determines the specific failure (not found / started / insufficient seats) and rolls back.
4. If 1 row returned: inserts the booking with the price read from `RETURNING ticket_price_inr`.
5. Commits the transaction.
6. Returns the created booking.

**Fields the backend never reads from the request body:** `userId`, `price`, `totalPrice`, `availableSeats`.

---

### 7.11 `GET /api/bookings/me`

**Access:** Authenticated user or administrator  
**Purpose:** Return all bookings belonging to the authenticated user.

**Query parameters:**

| Parameter | Type | Description |
|---|---|---|
| `page` | `integer` | Page number (default: `1`) |
| `limit` | `integer` | Results per page (default: `20`, max: `100`) |

**What the backend does:**
1. Reads `userId` from `req.user.userId` (JWT claim). Never from the query string or body.
2. Queries `bookings WHERE user_id = $userId ORDER BY booked_at DESC`.
3. Joins with `events` to include event name, venue, and start time in the response.
4. Returns the booking list.

---

### 7.12 `POST /api/bookings/:id/cancel`

**Access:** Authenticated (booking owner only)  
**Purpose:** Cancel a confirmed booking and restore the event's available seats.

**Path parameters:**

| Parameter | Type | Required | Constraints |
|---|---|---|---|
| `id` | `string` (UUID) | Yes | Must be a valid UUID |

**Request body:** None.

**What the backend does (inside a transaction):**

1. Locks the event row: `SELECT â€¦ FOR UPDATE`.
2. Locks the booking row: `SELECT â€¦ FOR UPDATE`.
3. Verifies `booking.user_id = req.user.userId` â†’ `403 BOOKING_OWNER_REQUIRED` if not.
4. Verifies `booking.status = 'confirmed'` â†’ `409 BOOKING_ALREADY_CANCELLED` if not.
5. Verifies `event.starts_at_utc > NOW()` â†’ `409 EVENT_ALREADY_STARTED` if not.
6. Updates `bookings SET status = 'cancelled', cancelled_at = now()`.
7. Updates `events SET available_seats = available_seats + booking.ticket_count`.
8. Commits the transaction.
9. Returns the updated booking.

Lock order is always event first, booking second, to prevent deadlocks (DATABASE.md Â§14.3).

---

## 8. Response Formats and Status Codes

### 8.1 Standard response envelope

**Success:**

```json
{
  "data": { ... },
  "meta": { ... }
}
```

`data` holds the primary payload. `meta` is optional; it carries pagination metadata when present.

**Error:**

```json
{
  "error": {
    "code":      "RESOURCE_NOT_FOUND",
    "message":   "Event not found.",
    "details":   [ ... ],
    "requestId": "req_01jx..."
  }
}
```

`details` is an optional array used for field-level validation errors (see Â§10).

> **Note:** ARCHITECTURE.md Â§10.3 recommends this envelope shape and marks it as subject to the API-format open question. The shape above is used as the implementation default. See Â§21 item 6.

### 8.2 HTTP status code reference

| Code | Meaning | Used when |
|---|---|---|
| `200 OK` | Success | Successful `GET`, `PUT`, cancellation |
| `201 Created` | Resource created | Successful `POST` that creates a record (register, event creation, booking) |
| `204 No Content` | Success, no body | Successful `DELETE` or logout |
| `400 Bad Request` | Validation error | Malformed JSON, missing required fields, invalid types or values |
| `401 Unauthorized` | Not authenticated | Missing, invalid, or expired JWT |
| `403 Forbidden` | Authenticated but not permitted | Wrong role, or attempting to cancel another user's booking |
| `404 Not Found` | Resource missing | Event or booking ID not found |
| `409 Conflict` | State conflict | Duplicate email, duplicate event code, insufficient seats, event already started, booking already cancelled |
| `500 Internal Server Error` | Unexpected failure | Unhandled exceptions, database errors not caught by domain logic |

### 8.3 Per-endpoint status codes

| Endpoint | Success | Key error codes |
|---|---|---|
| `POST /api/auth/register` | `201` | `400` (validation), `409` (duplicate email) |
| `POST /api/auth/login` | `200` | `400` (validation), `401` (invalid credentials) |
| `POST /api/auth/logout` | `204` | — |
| `GET /api/auth/me` | `200` | `401` (missing, invalid, or expired cookie; deleted user) |
| `GET /api/events` | `200` | — |
| `GET /api/events/search` | `200` | `400` (invalid filter values) |
| `GET /api/events/:id` | `200` | `400` (invalid UUID), `404` (not found) |
| `POST /api/events` | `201` | `400` (validation), `401`, `403`, `409` (duplicate code) |
| `PUT /api/events/:id` | `200` | `400`, `401`, `403`, `404`, `409` (duplicate code) |
| `DELETE /api/events/:id` | `204` | `401`, `403`, `404`, `409` (any booking record references the event) |
| `POST /api/events/:id/add-seats` | `200` | `400`, `401`, `403`, `404` |
| `POST /api/events/:id/book` | `201` | `400`, `401`, `404`, `409` (started / insufficient seats), `500` (`DATABASE_ERROR`) |
| `GET /api/bookings/me` | `200` | `401`, `500` (`DATABASE_ERROR`) |
| `POST /api/bookings/:id/cancel` | `200` | `401`, `403`, `404`, `409` (already cancelled / started), `500` (`DATABASE_ERROR`) |

### 8.4 Field types in responses

| Data type | JSON representation | Rationale |
|---|---|---|
| UUID | `string` | `"3fa85f64-5717-4562-b3fc-2c963f66afa6"` |
| Monetary amount | `string` | `"1500.00"` â€” avoids IEEE 754 precision loss on large INR values |
| UTC timestamp | `string` (ISO 8601) | `"2026-08-15T14:00:00.000Z"` |
| Integer count | `number` | `42` â€” integers are safe in JSON |
| Role / status | `string` | `"user"`, `"admin"`, `"confirmed"`, `"cancelled"` |

The frontend formats monetary strings as INR using `Intl.NumberFormat` with `{ style: 'currency', currency: 'INR' }` and Indian grouping. The frontend converts UTC strings to IST using `Intl.DateTimeFormat` with `timeZone: 'Asia/Kolkata'`.

### 8.5 Response shapes by endpoint

#### `POST /api/auth/register` â€” 201

```json
{
  "data": {
    "id":        "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "name":      "Priya Sharma",
    "email":     "priya@example.com",
    "role":      "user",
    "createdAt": "2026-08-01T10:30:00.000Z"
  }
}
```

`password_hash` is **never** included.

#### `POST /api/auth/login` â€” 200

```json
{
  "data": {
    "id":    "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "name":  "Priya Sharma",
    "email": "priya@example.com",
    "role":  "user"
  }
}
```

The JWT is delivered only via the HTTP-only `Set-Cookie` header and is never returned in the response body.

#### `POST /api/auth/logout` — 204

No response body. The response expires the `token` cookie using `Path=/api`, `HttpOnly`, `SameSite=Strict`, and the configured `Secure` attribute.

#### `GET /api/auth/me` — 200

```json
{
  "data": {
    "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "email": "priya@example.com",
    "role": "user"
  }
}
```

The identity and role come from the database row selected by the verified JWT subject. No user-supplied ID or role is accepted.

#### `GET /api/events` and `GET /api/events/search` â€” 200

```json
{
  "data": [
    {
      "id":              "evt-uuid",
      "eventCode":       "CONCERT-2026-001",
      "name":            "Summer Rock Festival",
      "venue":           "MMRDA Grounds, Mumbai",
      "category":        "concert",
      "startsAtUtc":     "2026-08-15T14:00:00.000Z",
      "ticketPriceInr":  "1500.00",
      "availableSeats":  48,
      "createdAt":       "2026-07-01T09:00:00.000Z",
      "updatedAt":       "2026-07-15T12:00:00.000Z"
    }
  ],
  "meta": {
    "page":        1,
    "limit":       20,
    "total":       1,
    "totalPages":  1
  }
}
```

#### `GET /api/events/:id` â€” 200

```json
{
  "data": {
    "id":              "evt-uuid",
    "eventCode":       "CONCERT-2026-001",
    "name":            "Summer Rock Festival",
    "venue":           "MMRDA Grounds, Mumbai",
    "category":        "concert",
    "startsAtUtc":     "2026-08-15T14:00:00.000Z",
    "ticketPriceInr":  "1500.00",
    "availableSeats":  48,
    "createdAt":       "2026-07-01T09:00:00.000Z",
    "updatedAt":       "2026-07-15T12:00:00.000Z"
  }
}
```

#### `POST /api/events` â€” 201

Same shape as `GET /api/events/:id`.

#### `PUT /api/events/:id` â€” 200

Same shape as `GET /api/events/:id`.

#### `DELETE /api/events/:id` â€” 204

No body.

#### `POST /api/events/:id/add-seats` â€” 200

```json
{
  "data": {
    "id":              "evt-uuid",
    "eventCode":       "CONCERT-2026-001",
    "name":            "Summer Rock Festival",
    "venue":           "MMRDA Grounds, Mumbai",
    "category":        "concert",
    "startsAtUtc":     "2026-08-15T14:00:00.000Z",
    "ticketPriceInr":  "1500.00",
    "availableSeats":  98,
    "createdAt":       "2026-07-01T09:00:00.000Z",
    "updatedAt":       "2026-08-01T11:00:00.000Z"
  }
}
```

#### `POST /api/events/:id/book` â€” 201

```json
{
  "data": {
    "id":              "bkg-uuid",
    "userId":          "usr-uuid",
    "eventId":         "evt-uuid",
    "ticketCount":     2,
    "unitPriceInr":    "1500.00",
    "totalPriceInr":   "3000.00",
    "status":          "confirmed",
    "bookedAt":        "2026-08-01T11:30:00.000Z",
    "cancelledAt":     null,
    "event": {
      "id":             "evt-uuid",
      "name":           "Summer Rock Festival",
      "venue":          "MMRDA Grounds, Mumbai",
      "startsAtUtc":    "2026-08-15T14:00:00.000Z",
      "availableSeats": 46
    }
  }
}
```

The nested `event` object returns updated availability after the booking so the frontend can refresh without a second request.

#### `GET /api/bookings/me` â€” 200

```json
{
  "data": [
    {
      "id":            "bkg-uuid",
      "userId":        "usr-uuid",
      "eventId":       "evt-uuid",
      "ticketCount":   2,
      "unitPriceInr":  "1500.00",
      "totalPriceInr": "3000.00",
      "status":        "confirmed",
      "bookedAt":      "2026-08-01T11:30:00.000Z",
      "cancelledAt":   null,
      "event": {
        "id":          "evt-uuid",
        "name":        "Summer Rock Festival",
        "venue":       "MMRDA Grounds, Mumbai",
        "category":    "concert",
        "startsAtUtc": "2026-08-15T14:00:00.000Z"
      }
    }
  ],
  "meta": {
    "page":       1,
    "limit":      20,
    "total":      1,
    "totalPages": 1
  }
}
```

#### `POST /api/bookings/:id/cancel` â€” 200

```json
{
  "data": {
    "id":            "bkg-uuid",
    "userId":        "usr-uuid",
    "eventId":       "evt-uuid",
    "ticketCount":   2,
    "unitPriceInr":  "1500.00",
    "totalPriceInr": "3000.00",
    "status":        "cancelled",
    "bookedAt":      "2026-08-01T11:30:00.000Z",
    "cancelledAt":   "2026-08-02T09:00:00.000Z",
    "event": {
      "id":             "evt-uuid",
      "name":           "Summer Rock Festival",
      "venue":          "MMRDA Grounds, Mumbai",
      "startsAtUtc":    "2026-08-15T14:00:00.000Z",
      "availableSeats": 48
    }
  }
}
```

The nested `event.availableSeats` returns the restored availability after cancellation.

---

## 9. Validation Rules

Validation is enforced by Zod schemas at the API boundary. The database provides a second line of enforcement through constraints (DATABASE.md Â§8, Â§9).

### 9.1 Registration validation

| Field | Rule |
|---|---|
| `name` | Required string, 1â€“255 characters |
| `email` | Required string, valid email format (`z.string().email()`), normalized to lowercase |
| `password` | Required string, minimum 8 characters |

### 9.2 Login validation

| Field | Rule |
|---|---|
| `email` | Required string, valid email format, normalized to lowercase |
| `password` | Required string, non-empty |

### 9.3 Event creation and update validation

| Field | Rule |
|---|---|
| `eventCode` | Required string, 1â€“100 characters, trimmed |
| `name` | Required string, 1â€“255 characters, trimmed |
| `venue` | Required string, 1â€“255 characters, trimmed |
| `category` | Required string, one of `'concert'`, `'conference'`, `'sports'`, `'theatre'` |
| `startsAtUtc` | Required string, valid ISO 8601 UTC datetime (`z.string().datetime()`) |
| `ticketPriceInr` | Required string matching `/^\d+(\.\d{1,2})?$/`; parsed value `>= 0` |
| `availableSeats` | Required integer `>= 0` |

### 9.4 Add-seats validation

| Field | Rule |
|---|---|
| `seats` | Required integer `>= 1` |

### 9.5 Booking validation

| Field | Rule |
|---|---|
| `tickets` | Required integer `>= 1` |
| `id` (path) | Valid UUID (`z.string().uuid()`) |

### 9.6 Cancellation validation

| Field | Rule |
|---|---|
| `id` (path) | Valid UUID (`z.string().uuid()`) |

### 9.7 Search query validation

| Parameter | Rule |
|---|---|
| `name` | Optional string, max 255 characters |
| `venue` | Optional string, max 255 characters |
| `category` | Optional string, one of the allowed category values |
| `dateFrom` | Optional ISO 8601 UTC string; must be before `dateTo` if both provided |
| `dateTo` | Optional ISO 8601 UTC string; must be after `dateFrom` if both provided |
| `priceMin` | Optional decimal string `>= 0`; must be `<= priceMax` if both provided |
| `priceMax` | Optional decimal string `>= 0` |
| `page` | Optional integer `>= 1`, default `1` |
| `limit` | Optional integer `1â€“100`, default `20` |

### 9.8 General validation rules

- Path parameters that are UUIDs are validated as UUIDs before any database query.
- Unexpected extra fields in request bodies are stripped (Zod `.strict()` or `.strip()`).
- An empty request body where a body is required returns `400` with `VALIDATION_ERROR`.
- All string fields are trimmed before validation and storage.
- Monetary string fields must match a decimal pattern before being passed to PostgreSQL as `NUMERIC`.

---

## 10. Error Response Convention

### 10.1 Error response shape

```json
{
  "error": {
    "code":      "VALIDATION_ERROR",
    "message":   "Request validation failed.",
    "details":   [
      {
        "field":   "email",
        "message": "Invalid email address."
      },
      {
        "field":   "password",
        "message": "Password must be at least 8 characters."
      }
    ],
    "requestId": "req_01jxabc123"
  }
}
```

| Field | Type | Present when |
|---|---|---|
| `code` | `string` | Always |
| `message` | `string` | Always |
| `details` | `array` | Validation errors with per-field breakdown |
| `requestId` | `string` | Always â€” correlates logs to responses |

### 10.2 Application error codes

| Code | HTTP status | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | `400` | One or more request fields failed validation |
| `AUTHENTICATION_REQUIRED` | `401` | No token, invalid token, or expired token |
| `INVALID_CREDENTIALS` | `401` | Email or password did not match (login only) |
| `FORBIDDEN` | `403` | Authenticated but insufficient role or not the booking owner |
| `BOOKING_OWNER_REQUIRED` | `403` | The booking belongs to a different user |
| `RESOURCE_NOT_FOUND` | `404` | Event or booking not found by the given ID |
| `DUPLICATE_EMAIL` | `409` | A user with this email already exists |
| `DUPLICATE_EVENT_CODE` | `409` | An event with this code already exists |
| `INSUFFICIENT_SEATS` | `409` | Requested ticket count exceeds available seats |
| `EVENT_ALREADY_STARTED` | `409` | The event's start time has passed |
| `BOOKING_ALREADY_CANCELLED` | `409` | The booking is already in `cancelled` status |
| `CONFLICT` | `409` | Generic conflict (including deleting an event referenced by any booking record) |
| `DATABASE_ERROR` | `500` | Unexpected database failure |
| `INTERNAL_ERROR` | `500` | Unexpected server failure |

### 10.3 Rules for error responses

- Never include a stack trace in production responses.
- Never include `password_hash`, `JWT_SECRET`, `DATABASE_URL`, or any internal implementation detail.
- `401` responses for authentication/login failures must not reveal whether the email exists (use the same `INVALID_CREDENTIALS` code and message for both "email not found" and "wrong password").
- `requestId` must be generated per request (e.g. using `crypto.randomUUID()` or `nanoid`) and included in structured logs for correlation.

### 10.4 Central error middleware

All controllers delegate to one Express error middleware that:

1. Maps known domain error types to their HTTP status and error code.
2. Logs unexpected errors with the request ID, route, and error details.
3. Returns `INTERNAL_ERROR` with `500` for any error not mapped to a domain type.
4. Omits stack traces from the response body when `NODE_ENV=production`.

---

## 11. Event Search, Filtering, and Pagination

### 11.1 `GET /api/events` â€” upcoming event list

Returns all events where `starts_at_utc > NOW()`, ordered by `starts_at_utc ASC`.

This endpoint returns events without any search criteria. It supports `page` and `limit` for pagination.

### 11.2 `GET /api/events/search` â€” search and filter

All criteria are optional and combined with `AND`. The upcoming-events filter (`starts_at_utc > NOW()`) is always applied regardless of which other filters are active.

**SQL query structure (illustrative):**

```sql
SELECT * FROM events
WHERE starts_at_utc > NOW()
  AND ($name    IS NULL OR name    ILIKE '%' || $name    || '%')
  AND ($venue   IS NULL OR venue   ILIKE '%' || $venue   || '%')
  AND ($category IS NULL OR category = $category)
  AND ($dateFrom IS NULL OR starts_at_utc >= $dateFrom)
  AND ($dateTo   IS NULL OR starts_at_utc <= $dateTo)
  AND ($priceMin IS NULL OR ticket_price_inr >= $priceMin)
  AND ($priceMax IS NULL OR ticket_price_inr <= $priceMax)
ORDER BY starts_at_utc ASC
LIMIT $limit OFFSET $offset
```

All parameters are passed as parameterized values. The `ILIKE` patterns are constructed server-side from validated input, never from raw user strings interpolated into SQL.

### 11.3 Pagination

Pagination is cursor-offset based using `page` and `limit`.

| Parameter | Default | Maximum |
|---|---|---|
| `page` | `1` | No hard limit |
| `limit` | `20` | `100` |

The `meta` object in the response carries:

```json
{
  "page":       1,
  "limit":      20,
  "total":      143,
  "totalPages": 8
}
```

`total` is the count of matching rows without the `LIMIT`/`OFFSET`. `totalPages` is `Math.ceil(total / limit)`.

> **Note:** Whether pagination is required is listed as an open question in PRD Â§17 item 12. This document defines pagination as the default implementation because it protects against unbounded result sets. See Â§21 item 7.

### 11.4 Availability display rules

The backend returns `availableSeats` as a numeric integer. The frontend applies the display rule:

| `availableSeats` | Display |
|---|---|
| `0` | `Sold out` |
| `1â€“10` | `Limited availability` (and the numeric count) |
| `> 10` | Numeric count only |

This rule is applied consistently in event cards, event details, booking screens, and admin views (PRD Â§6.2, DESIGN.md Â§6.6).

---

## 12. Booking and Cancellation API Flows

### 12.1 Booking flow

```
Client                        Backend                        Database
  |                              |                               |
  | POST /api/events/:id/book    |                               |
  | { tickets: 2 }               |                               |
  |----------------------------->|                               |
  |                              | authenticate middleware       |
  |                              | validate tickets >= 1         |
  |                              |                               |
  |                              | BEGIN TRANSACTION             |
  |                              |------------------------------>|
  |                              |                               |
  |                              | UPDATE events                 |
  |                              | SET available_seats -= 2      |
  |                              | WHERE id = $id                |
  |                              |   AND starts_at_utc > now()   |
  |                              |   AND available_seats >= 2    |
  |                              | RETURNING ticket_price_inr    |
  |                              |------------------------------>|
  |                              |<------------------------------|
  |                              | 0 rows? determine error,      |
  |                              | ROLLBACK, return 409          |
  |                              | 1 row? continue               |
  |                              |                               |
  |                              | INSERT INTO bookings          |
  |                              | (price from RETURNING)        |
  |                              |------------------------------>|
  |                              |                               |
  |                              | COMMIT                        |
  |                              |------------------------------>|
  |                              |<------------------------------|
  |                              |                               |
  | 201 { data: booking + event }|                               |
  |<-----------------------------|                               |
```

**Error determination when 0 rows returned from UPDATE:**

The service runs a separate read-only query to distinguish the failure:

```sql
SELECT id, starts_at_utc, available_seats FROM events WHERE id = $event_id
```

- Row not found â†’ `404 RESOURCE_NOT_FOUND`
- `starts_at_utc <= now()` â†’ `409 EVENT_ALREADY_STARTED`
- `available_seats < tickets` â†’ `409 INSUFFICIENT_SEATS`

This secondary query is outside the original transaction (which was rolled back) and is for error diagnosis only. It does not affect any state.

### 12.2 Concurrency safety

Two concurrent requests attempting to book the last N seats are safe:

- Request A executes `UPDATE â€¦ WHERE available_seats >= 2` and obtains a row lock.
- Request B executes the same statement and blocks until A's lock is released.
- After A commits (`available_seats` decremented), B resumes, finds `available_seats < 2`, and returns 0 rows.
- B's transaction rolls back; B receives `409 INSUFFICIENT_SEATS`.

No application-level locking or `SERIALIZABLE` isolation is required (DATABASE.md Â§14.2).

### 12.3 Cancellation flow

```
Client                            Backend                        Database
  |                                  |                               |
  | POST /api/bookings/:id/cancel    |                               |
  |--------------------------------->|                               |
  |                                  | authenticate middleware       |
  |                                  | validate booking UUID         |
  |                                  |                               |
  |                                  | BEGIN TRANSACTION             |
  |                                  |------------------------------>|
  |                                  |                               |
  |                                  | SELECT events FOR UPDATE      |
  |                                  |------------------------------>|
  |                                  |                               |
  |                                  | SELECT bookings FOR UPDATE    |
  |                                  |------------------------------>|
  |                                  |                               |
  |                                  | check: booking.user_id ==     |
  |                                  |   req.user.userId?            |
  |                                  | check: booking.status ==      |
  |                                  |   'confirmed'?                |
  |                                  | check: event.starts_at_utc >  |
  |                                  |   now()?                      |
  |                                  | any fail? ROLLBACK + error    |
  |                                  |                               |
  |                                  | UPDATE bookings               |
  |                                  | SET status = 'cancelled'      |
  |                                  |------------------------------>|
  |                                  |                               |
  |                                  | UPDATE events                 |
  |                                  | SET available_seats += n      |
  |                                  |------------------------------>|
  |                                  |                               |
  |                                  | COMMIT                        |
  |                                  |------------------------------>|
  |                                  |<------------------------------|
  |                                  |                               |
  | 200 { data: booking + event }    |                               |
  |<---------------------------------|                               |
```

### 12.4 Business rules enforced during cancellation

| Rule | Enforcement point |
|---|---|
| User must be authenticated | `authenticate` middleware |
| Booking ID must be a valid UUID | Zod path parameter validation |
| Booking must exist | `SELECT FOR UPDATE`; `404` if not found |
| Booking must belong to the authenticated user | Service check on locked row; `403 BOOKING_OWNER_REQUIRED` |
| Booking must be in `confirmed` status | Service check on locked row; `409 BOOKING_ALREADY_CANCELLED` |
| Event must not have started | Service check using `event.starts_at_utc`; `409 EVENT_ALREADY_STARTED` |
| Seat restoration must equal `booking.ticket_count` | Hardcoded in the service; not user-supplied |
| Both updates must be atomic | Transaction; rollback if either fails |

---

## 13. Admin Event Management APIs

All endpoints in this section require a valid JWT with `role = 'admin'`. They are protected by both `authenticate` and `requireAdmin` middleware.

### 13.1 Create event (`POST /api/events`)

Validates all event fields, checks `event_code` uniqueness, and inserts the event. Returns `409 DUPLICATE_EVENT_CODE` if the code already exists (enforced by the `events_event_code_unique` database constraint, caught and mapped to this error code).

### 13.2 Update event (`PUT /api/events/:id`)

Replaces all event fields. Enforces `event_code` uniqueness against other events (not the event being updated). The uniqueness check logic must exclude the current event ID:

```sql
SELECT id FROM events
WHERE event_code = $event_code
  AND id <> $current_event_id
```

If a match is found â†’ `409 DUPLICATE_EVENT_CODE`.

### 13.3 Delete event (`DELETE /api/events/:id`)

Return `409 CONFLICT` whenever any booking row references the event, including rows with `cancelled` status. PostgreSQL enforces this through the `bookings_event_fk` foreign key's `ON DELETE RESTRICT` behavior. Return `204` only when the event is deleted and no booking rows reference it; return `404 RESOURCE_NOT_FOUND` when the event does not exist.

### 13.4 Add seats (`POST /api/events/:id/add-seats`)

Increments `available_seats` using an atomic `UPDATE â€¦ SET available_seats = available_seats + $seats`. The database `CHECK (available_seats >= 0)` constraint remains effective. Validates `seats >= 1` before the update.

### 13.5 Admin-only event fields

The event response shape is identical for public and admin endpoints. No additional admin-only fields are defined for the MVP. The `createdAt` and `updatedAt` timestamps may be omitted from public event responses if the product chooses to hide them, but this is not currently required.

---

## 14. External APIs and Integrations

**No external API integrations are required for the MVP.**

The Event Ticket Booking System is a self-contained application. All data is stored in and served from PostgreSQL. The system does not call any third-party API at runtime.

Integrations that are explicitly out of scope (PRD Â§16):

| Integration | Status |
|---|---|
| Payment gateway (Razorpay, Stripe, etc.) | Out of scope |
| Email or SMS provider | Out of scope |
| Calendar integration | Out of scope |
| Analytics platform | Out of scope |
| QR code / ticket scanning service | Out of scope |
| External event catalog | Out of scope |
| AI or recommendation service | Out of scope |

The optional live deployment (PRD Â§15) may use a hosting provider's managed PostgreSQL service, but that is infrastructure configuration, not an API integration.

---

## 15. Webhooks and Signature Verification

**No webhooks are required for the MVP.**

The application does not receive callbacks from any external service. There are no payment, notification, or event-sync webhooks to implement. Webhook infrastructure would only be needed if payment processing, email notifications, or external event catalog integrations were approved â€” all of which are explicitly out of scope (PRD Â§16).

If webhooks are added in the future, they should:
- Verify payload signatures using an HMAC-SHA256 header comparison.
- Use a `rawBody` buffer for signature verification before JSON parsing.
- Return `200` immediately after signature verification, process asynchronously.
- Record undelivered or failed webhook events for retry.

---

## 16. Rate Limiting and Abuse Prevention

### 16.1 Rate limiting strategy

The MVP does not require a dedicated rate-limiting infrastructure service. Express middleware (`express-rate-limit` or equivalent) is sufficient at assessment scale.

### 16.2 Recommended limits by endpoint group

| Endpoint group | Limit | Window | Rationale |
|---|---|---|---|
| `POST /api/auth/register` | 10 requests | 15 minutes | Prevents automated account creation |
| `POST /api/auth/login` | 10 requests | 15 minutes | Mitigates credential-stuffing attacks |
| All other public endpoints | 100 requests | 1 minute | Prevents bulk scraping |
| Authenticated endpoints | 200 requests | 1 minute | Permits normal multi-tab usage |

### 16.3 Rate limit response

When a rate limit is exceeded, the server responds:

```
HTTP 429 Too Many Requests
Retry-After: 60

{
  "error": {
    "code":      "RATE_LIMIT_EXCEEDED",
    "message":   "Too many requests. Please try again later.",
    "requestId": "req_01jx..."
  }
}
```

### 16.4 Additional abuse controls

- **Request size limit:** Reject request bodies larger than 10 KB using Express `json({ limit: '10kb' })`. This prevents oversized JSON payload attacks.
- **CORS:** Configure `cors` middleware to allow only the approved frontend origin (`CORS_ORIGIN` env variable). Do not use a wildcard origin in production.
- **Security headers:** Use `helmet` middleware to set standard security headers (Content-Security-Policy, X-Frame-Options, etc.).
- **Input sanitization:** Zod validation rejects unexpected fields and enforces types. No additional sanitization library is required because the application uses parameterized SQL.

---

## 17. Required Environment Variables

The backend validates all required variables at startup and fails fast with a clear configuration error if any are absent.

### 17.1 Backend environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NODE_ENV` | Yes | `'development'`, `'test'`, or `'production'` |
| `PORT` | Yes | HTTP port for the Express server |
| `DATABASE_URL` | Yes | PostgreSQL connection URL (e.g. `postgresql://user:pass@host:5432/dbname`) |
| `JWT_SECRET` | Yes | Secret used to sign and verify JWTs; minimum 32 characters; never committed to source code |
| `JWT_EXPIRES_IN` | Yes | Token lifetime (e.g. `'7d'`, `'24h'`); see Â§21 item 2 |
| `CORS_ORIGIN` | Yes | Allowed frontend origin (e.g. `http://localhost:5173` for local dev) |
| `APP_TIMEZONE` | Yes | `'Asia/Kolkata'` â€” used for display-related configuration context |
| `APP_CURRENCY` | Yes | `'INR'` â€” used for display-related configuration context |
| `LOG_LEVEL` | No | Logging verbosity; default `'info'` |
| `COOKIE_SECURE` | Production | `'true'` in production to set the `Secure` flag on the JWT cookie |
| `RATE_LIMIT_AUTH_MAX` | No | Override for auth endpoint rate limit; default `10` |
| `RATE_LIMIT_AUTH_WINDOW_MS` | No | Override for auth window in milliseconds; default `900000` (15 min) |

### 17.2 Frontend environment variables

| Variable | Required | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | Public backend base URL (e.g. `http://localhost:4000/api`) |
| `VITE_APP_CURRENCY` | No | Display constant; default `'INR'` |
| `VITE_APP_TIMEZONE` | No | Display constant; default `'Asia/Kolkata'` |

Frontend variables are build-time public configuration. They must never contain credentials, signing keys, or database connection strings.

### 17.3 Security rules

- `DATABASE_URL` and `JWT_SECRET` are never committed to source control.
- Use `.env.example` files to document required variables without real values.
- Use `.gitignore` to exclude `.env`, `.env.local`, and `.env.production` files.
- Never log environment variable values, especially `JWT_SECRET` and `DATABASE_URL`.

---

## 18. Data Privacy and Sensitive Information

### 18.1 Data returned in responses

| Field | Returned | Conditions |
|---|---|---|
| `users.id` | Yes | In all user-scoped responses |
| `users.name` | Yes | In registration and login responses |
| `users.email` | Yes | In registration and login responses for the authenticated user only |
| `users.role` | Yes | In registration and login responses |
| `users.password_hash` | **Never** | Stripped at the repository layer before any response mapping |
| `users.created_at` / `updated_at` | Optional | May be included in user profile responses; not required by PRD |
| `bookings.userId` | Yes | Included in booking responses; only the booking owner receives their own bookings |
| All booking financial fields | Yes | Returned to the booking owner |

### 18.2 What the API never reveals

- Password hashes or plaintext passwords.
- JWT signing secrets.
- Database connection details.
- Internal stack traces (in production).
- Whether a login email exists in the database (login errors use a uniform `INVALID_CREDENTIALS` code).
- Another user's bookings, name, email, or booking history.

### 18.3 Logging rules

The application logs:

- Request ID, HTTP method, route, response status, and duration.
- Authenticated user ID (not name or email) for protected endpoints.
- Error codes for failed operations.

The application never logs:

- Passwords or password hashes.
- JWTs.
- Full request bodies containing credentials.
- `DATABASE_URL` or `JWT_SECRET`.
- Personal data beyond user ID in operational logs.

### 18.4 Frontend responsibilities

The frontend:

- Does not store the JWT in `localStorage` or `sessionStorage` if the cookie transport is used.
- Does not persist seat counts, prices, or availability from earlier API calls and use them for booking calculations.
- Always reads availability from the most recent API response.
- Does not send user IDs, prices, roles, or availability values as booking inputs.

---

## 19. Failure Handling and Transaction Safety

### 19.1 Booking transaction failure modes

| Failure | Action | Outcome |
|---|---|---|
| Event not found | Roll back (no-op); return `404` | No booking created; availability unchanged |
| Event has started | Roll back; return `409 EVENT_ALREADY_STARTED` | No booking created; availability unchanged |
| Insufficient seats | Roll back; return `409 INSUFFICIENT_SEATS` | No booking created; availability unchanged |
| DB constraint violation | Roll back; map to appropriate error | No booking created; availability unchanged |
| Unexpected DB error during `INSERT INTO bookings` | Roll back; return `500 DATABASE_ERROR` | No booking created; availability restored to pre-update state |
| Connection lost mid-transaction | PostgreSQL rolls back automatically; return `500` | No partial state committed |

### 19.2 Cancellation transaction failure modes

| Failure | Action | Outcome |
|---|---|---|
| Booking not found | Roll back; return `404` | No state change |
| Not the booking owner | Roll back; return `403 BOOKING_OWNER_REQUIRED` | No state change |
| Booking already cancelled | Roll back; return `409 BOOKING_ALREADY_CANCELLED` | No state change |
| Event has started | Roll back; return `409 EVENT_ALREADY_STARTED` | No state change |
| Unexpected DB error | Roll back; return `500 DATABASE_ERROR` | No state change |

### 19.3 Database connection hygiene

```
pool.connect()
  â†’ client
BEGIN
  â†’ operation A
  â†’ operation B
COMMIT (or ROLLBACK on any error)
finally: client.release()
```

`client.release()` runs in a `finally` block to prevent connection leaks regardless of success or failure. Transaction rollbacks are explicit in `catch` blocks before `release`.

### 19.4 Partial update prevention

- Booking creation and seat decrement are in one transaction. Neither can succeed without the other.
- Cancellation status update and seat increment are in one transaction. Neither can succeed without the other.
- Event creation (`INSERT`) is a single atomic statement.
- Event update (`UPDATE`) is a single atomic statement.
- Seat addition (`UPDATE â€¦ SET available_seats = available_seats + n`) is a single atomic statement.

### 19.5 Stale availability

The booking flow never uses a seat count from the frontend or from an earlier request. The authoritative availability check is the `WHERE available_seats >= n` predicate in the `UPDATE` statement executed within the booking transaction. Frontend availability display is informational only.

### 19.6 Frontend duplicate-submission prevention

The frontend disables the Book and Cancel buttons after the first submission and shows a loading state. This reduces duplicate requests but does not replace server-side idempotency. If a duplicate request reaches the server:

- A second `POST /api/events/:id/book` from the same user is a valid second booking (whether multiple bookings per user per event are allowed is an open question â€” Â§21 item 8).
- A second `POST /api/bookings/:id/cancel` returns `409 BOOKING_ALREADY_CANCELLED`.

---

## 20. API Testing Requirements

### 20.1 Test approach

ARCHITECTURE.md Â§16 specifies Test-Driven Development (Red-Green-Refactor). Backend API behavior is verified through unit tests (business logic in isolation) and integration tests (HTTP requests against a real PostgreSQL test database).

### 20.2 Unit test coverage targets

| Behavior | Test type |
|---|---|
| Zod schema validation â€” valid and invalid inputs for every endpoint | Unit |
| Booking service: ticket count validation | Unit |
| Booking service: price snapshot calculation (`total = unit * count`) | Unit |
| Cancellation service: ownership check | Unit |
| Cancellation service: status check (already cancelled) | Unit |
| Cancellation service: eligibility check (event started) | Unit |
| Event service: `event_code` uniqueness (create and update) | Unit |
| Error mapping: domain errors â†’ HTTP status + error code | Unit |
| JWT: sign, verify, expired token detection | Unit |
| Password: hash and verify functions | Unit |

### 20.3 Integration test coverage targets

Each integration test runs against an isolated PostgreSQL test database. Database state is reset between tests.

| Scenario | Expected outcome |
|---|---|
| `POST /api/auth/register` with valid data | `201`; user record created; no `password_hash` in response |
| `POST /api/auth/register` with duplicate email | `409 DUPLICATE_EMAIL` |
| `POST /api/auth/login` with valid credentials | `200`; JWT issued |
| `POST /api/auth/login` with wrong password | `401 INVALID_CREDENTIALS` |
| `GET /api/events` | `200` | — |
| `GET /api/events/search` with category filter | `200`; correct events returned |
| `GET /api/events/search` with date range filter | `200`; correct events returned |
| `GET /api/events/search` with price range filter | `200`; correct events returned |
| `GET /api/events/:id` with valid ID | `200`; correct event returned |
| `GET /api/events/:id` with unknown ID | `404 RESOURCE_NOT_FOUND` |
| `POST /api/events` as admin, valid data | `201`; event created |
| `POST /api/events` with duplicate event code | `409 DUPLICATE_EVENT_CODE` |
| `POST /api/events` as non-admin | `403 FORBIDDEN` |
| `PUT /api/events/:id` as admin, valid data | `200`; event updated |
| `PUT /api/events/:id` with duplicate code (different event) | `409 DUPLICATE_EVENT_CODE` |
| `DELETE /api/events/:id` as admin, no bookings | `204` |
| `DELETE /api/events/:id` with any booking row, confirmed or cancelled | `409 CONFLICT` |
| `POST /api/events/:id/add-seats` as admin | `200`; `available_seats` increased |
| `POST /api/events/:id/book` with valid quantity | `201`; booking created; `available_seats` decreased |
| `POST /api/events/:id/book` with more tickets than available | `409 INSUFFICIENT_SEATS` |
| `POST /api/events/:id/book` for a past or started event | `409 EVENT_ALREADY_STARTED` |
| `POST /api/events/:id/book` with `tickets = 0` | `400 VALIDATION_ERROR` |
| `POST /api/events/:id/book` unauthenticated | `401 AUTHENTICATION_REQUIRED` |
| `GET /api/bookings/me` | `200`; only the authenticated user's bookings returned |
| `GET /api/bookings/me` as user A does not return user B's bookings | `200`; empty or own only |
| `POST /api/bookings/:id/cancel` valid eligible booking | `200`; status `cancelled`; seats restored |
| `POST /api/bookings/:id/cancel` already cancelled | `409 BOOKING_ALREADY_CANCELLED` |
| `POST /api/bookings/:id/cancel` after event start | `409 EVENT_ALREADY_STARTED` |
| `POST /api/bookings/:id/cancel` by different user | `403 BOOKING_OWNER_REQUIRED` |
| Concurrent booking requests exhausting available seats | Only requests that fit within capacity succeed; `available_seats` never negative |
| Transaction rollback on booking failure | `available_seats` unchanged after rejected booking |
| Price snapshot stored correctly | `unit_price_inr` in booking equals `ticket_price_inr` at time of booking |
| Booking total calculation | `total_price_inr = unit_price_inr * ticket_count` |

### 20.4 Test data principles

- Use fixed, deterministic event start times (`NOW() + INTERVAL '30 days'` for future events; `NOW() - INTERVAL '1 day'` for past events).
- Reset database tables between test runs using `TRUNCATE â€¦ RESTART IDENTITY CASCADE` or test-scoped transactions.
- Use unique email addresses and event codes per test to prevent cross-test contamination.
- Never use production credentials or real data in test environments.

---

## 21. Open Questions and Technical Decisions

| # | Question | Source | Impact | Recommended default |
|---|---|---|---|---|
| **1** | Should the JWT be transported via a secure HTTP-only cookie or via an `Authorization: Bearer` header? | ARCHITECTURE.md §9.2, §19.1 | Affects cookie vs. response token and CSRF considerations | **Resolved:** Use the HTTP-only `token` cookie, `SameSite=Strict`, `Path=/api`, and `Secure` when configured. Bearer tokens are not accepted.
| **2** | What is the JWT expiration and refresh policy? Should there be a refresh token or just a single access token? | PRD Â§17 item 4; ARCHITECTURE.md Â§19.2 | Affects `JWT_EXPIRES_IN` value and whether a `/api/auth/refresh` endpoint is needed | Single access token with a 7-day expiration for MVP simplicity. No refresh endpoint unless the expiration is set short (< 1 hour). |
| **3** | Should `GET /api/events/:id` be explicitly listed as a required endpoint? | PRD Â§8.4 implies it; PRD Â§10.1 omits it from the summary table | Missing from the PRD endpoint summary but required for the event-detail page | Add as a required endpoint. Document the discrepancy here. |
| **4** | What is the full password policy? | PRD Â§17 item 2 | Affects Zod validation rule for `password`; no DB change needed | Minimum 8 characters for MVP; no complexity requirements unless specified |
| **5** | What is the event-deletion policy when booking records exist? | PRD Â§17 items 6â€“8; DATABASE.md Open Question 1 | Determines `DELETE /api/events/:id` behavior â€” reject with `409`, cascade-cancel, or soft-delete | Current API behavior rejects deletion with `409 CONFLICT` whenever any booking row references the event, including cancelled rows, matching `ON DELETE RESTRICT`. A future policy change would require an explicitly approved database/application design change. |
| **6** | What is the exact API response envelope format? | PRD Â§17 item 11; ARCHITECTURE.md Â§10.3 | Affects all response shapes; must be agreed before frontend integration | Use `{ "data": â€¦ }` for success and `{ "error": { code, message, details?, requestId } }` for errors, as defined in Â§8.1 of this document. |
| **7** | Are pagination, sorting, and result-count metadata required for event and booking lists? | PRD Â§17 item 12 | Affects response shape (`meta` object) and query structure | Include pagination by default to prevent unbounded queries. Default `limit=20`, max `limit=100`. |
| **8** | May a user create multiple bookings for the same event? | PRD Â§17 item 9; DATABASE.md Open Question 2 | Determines whether a `UNIQUE (user_id, event_id)` constraint is added to `bookings` and whether the booking API enforces a per-event cap | Permit multiple bookings per user per event (no constraint). The seat-availability check prevents implicit over-booking. |
| **9** | Should registration automatically log the user in? | PRD Â§17 item 3 | Determines whether `POST /api/auth/register` returns a JWT | Do not auto-login on registration for the MVP. Return the created user profile and require a separate login call. This simplifies the registration flow. |
| **10** | Should there be a `POST /api/auth/logout` endpoint? | PRD §17 item 4 | Clear the HTTP-only cookie on logout | **Resolved:** The endpoint returns 204 and expires the token cookie. Copied JWTs remain valid only until expiration.
| **11** | How is the administrator account initially provisioned? | PRD Â§17 item 5; ARCHITECTURE.md Â§7.5 | Not an API question but affects whether a hidden admin-creation endpoint or a seed script is needed | Seed script only. No public or authenticated API endpoint that promotes a user to admin. Admin provisioning is an operational concern, not a product API. |
| **12** | Should `PUT /api/events/:id` allow updating `availableSeats` directly? | Not stated in PRD | Updating available seats via `PUT` could conflict with live booking counts. `add-seats` already handles capacity increases. | Exclude `availableSeats` from `PUT /api/events/:id`. Available seats are only modified by the booking, cancellation, and add-seats flows. |
| **13** | Should `GET /api/events` and `GET /api/events/search` be merged into one endpoint? | Architecture decision | Two endpoints add clarity â€” one for browsing, one for search. The overlap is minimal. | Keep separate endpoints as defined by PRD Â§10.1. `GET /api/events` for browsing, `GET /api/events/search` for parameterized search. |
| **14** | What AI tool name and email must be used for the required co-author commit trailers? | PRD Â§14.1, Â§17 item 18 | Affects Git commit messages; not an API concern | Resolve per assessment submission instructions. Not an API design decision. |

---

## Appendix A: Conflicts and Discrepancies Between Source Documents

| # | Discrepancy | Documents | Resolution |
|---|---|---|---|
| **A1** | `GET /api/events/:id` is implied by PRD Â§8.4 (Event Details page) and ARCHITECTURE.md Â§10.2 but absent from the PRD Â§10.1 endpoint summary table. | PRD Â§8.4 vs. PRD Â§10.1 | Add the endpoint as required. The PRD summary table is likely incomplete rather than intentionally excluding it. Documented in Open Questions Â§21 item 3. |
| **A2** | PRD Â§10.1 lists `GET /api/events/search` as a separate endpoint from `GET /api/events`. ARCHITECTURE.md Â§10.2 also lists both. Some implementations merge search/filter into `GET /api/events` via query parameters. | PRD Â§10.1; ARCHITECTURE.md Â§10.2 | Respect the two-endpoint split as specified. `GET /api/events` for plain listing; `GET /api/events/search` for filtered search. |
| **A3** | DATABASE.md uses `startsAtUtc` as the column name convention. The API field names in this document use `startsAtUtc` (camelCase) consistently. The database column is `starts_at_utc` (snake_case). | DATABASE.md | The repository layer maps snake_case DB columns to camelCase API fields. This is standard practice and not a conflict. |
| **A4** | DATABASE.md leaves the event-deletion business policy open while defining `ON DELETE RESTRICT` for booking references. PRD Â§5.4 requires deletion not to leave booking data inconsistent. | DATABASE.md; PRD Â§5.4 | The current API returns `409 CONFLICT` if any booking row references the event, whether confirmed or cancelled. This follows the actual foreign-key behavior and is documented in Open Questions Â§21 item 5. |

---

*This document is consistent with PRD.md (Requirements baseline), ARCHITECTURE.md, and DATABASE.md as read on the date of authoring. Any change to those source documents that affects API behavior should trigger a review of the relevant sections here.*




