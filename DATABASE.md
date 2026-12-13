# Database Design Document

## Event Ticket Booking System

**Status:** Design baseline  
**Source of truth:** PRD.md, ARCHITECTURE.md  
**Database:** PostgreSQL

---

## Table of Contents

1. [Database Technology and Reasoning](#1-database-technology-and-reasoning)
2. [Database Design Principles](#2-database-design-principles)
3. [Complete Table Definitions](#3-complete-table-definitions)
4. [Columns and Data Types](#4-columns-and-data-types)
5. [Primary Keys and Foreign Keys](#5-primary-keys-and-foreign-keys)
6. [Entity Relationships](#6-entity-relationships)
7. [ER Diagram](#7-er-diagram)
8. [Unique Constraints and Check Constraints](#8-unique-constraints-and-check-constraints)
9. [Database-Level Validation](#9-database-level-validation)
10. [Indexing Strategy](#10-indexing-strategy)
11. [Data Ownership and Authorization](#11-data-ownership-and-authorization)
12. [Row-Level Security](#12-row-level-security)
13. [Sensitive Data Handling](#13-sensitive-data-handling)
14. [Transaction Management and Concurrency Control](#14-transaction-management-and-concurrency-control)
15. [Booking and Cancellation Data Integrity](#15-booking-and-cancellation-data-integrity)
16. [Migration Strategy](#16-migration-strategy)
17. [Seed Data Strategy](#17-seed-data-strategy)
18. [Backup and Recovery Considerations](#18-backup-and-recovery-considerations)
19. [Open Questions and Technical Decisions](#19-open-questions-and-technical-decisions)

---

## 1. Database Technology and Reasoning

**Selected database:** PostgreSQL (required by PRD.md and ARCHITECTURE.md).

PostgreSQL satisfies every constraint imposed by this product:

| Requirement | PostgreSQL capability used |
|---|---|
| Atomic booking and cancellation | Full ACID transactions with `BEGIN`/`COMMIT`/`ROLLBACK` |
| Prevent overselling under concurrency | `UPDATE … WHERE available_seats >= n RETURNING …` as a conditional atomic decrement |
| Exact decimal monetary values | `NUMERIC(12,2)` stores INR amounts without floating-point rounding |
| UTC event and booking timestamps | `TIMESTAMPTZ` stores an unambiguous UTC instant; PostgreSQL handles timezone arithmetic |
| Enforce uniqueness at the database level | `UNIQUE` constraints on `users.email` and `events.event_code` |
| Non-negative seat counts | `CHECK (available_seats >= 0)` as a last-resort database guard |
| Row-level locks for cancellation | `SELECT … FOR UPDATE` on the event and booking rows |
| Parameterized queries | Supported by the `pg` Node.js driver through `$1`, `$2` placeholder syntax |
| Versioned schema migrations | Supported by any SQL migration runner; plain `.sql` files are sufficient for the MVP |

No ORM is required. The `pg` driver with explicit SQL keeps transaction boundaries visible in the booking and cancellation modules, as ARCHITECTURE.md recommends.

---

## 2. Database Design Principles

The following principles govern every decision in this document.

**Normalized over duplicated.** Data is stored once and referenced by foreign key. The `unit_price_inr` snapshot in `bookings` is a deliberate, PRD-required exception: it preserves the price at booking time so that historical totals remain stable if an event price changes.

**Minimum necessary tables.** Only three entity tables are required: `users`, `events`, and `bookings`. No junction table, category table, or availability-history table is needed for the MVP.

**UTC everywhere.** All `TIMESTAMPTZ` columns store UTC instants. IST display (`Asia/Kolkata`) is a presentation concern handled in the application layer. The database never stores localized strings or offsets.

**Constraints as a second line of defense.** Application code validates inputs first. Database constraints (`CHECK`, `UNIQUE`, `NOT NULL`, foreign keys) provide a final safety net that remains effective even if application code has a bug or if direct database access occurs during migration or testing.

**No premature optimization.** Indexes are defined only where the actual application queries justify them. Partial indexes and composite indexes are introduced only when a plain single-column index is demonstrably insufficient.

**Soft-delete bookings, hard-delete events.** PRD §5.8 and §6.4 require booking records to persist after cancellation. The deletion policy for events with confirmed bookings is an open question (PRD §17 item 6; ARCHITECTURE.md §19 item 9); the schema accommodates both options without data loss.

**Exact monetary arithmetic.** `NUMERIC(12,2)` supports values up to `9,999,999,999.99 INR`. This covers any realistic ticket price. The application enforces `total_price_inr = unit_price_inr * ticket_count`; the column stores the pre-calculated snapshot.

---

## 3. Complete Table Definitions

### 3.1 `users`

Stores registered accounts. Administrators are distinguished by role only; there is no separate admin table.

```sql
CREATE TABLE users (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(255)  NOT NULL,
  email         VARCHAR(320)  NOT NULL,
  password_hash VARCHAR(255)  NOT NULL,
  role          VARCHAR(10)   NOT NULL DEFAULT 'user',
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT users_email_unique   UNIQUE (email),
  CONSTRAINT users_role_check     CHECK  (role IN ('user', 'admin'))
);
```

### 3.2 `events`

Stores event data. `available_seats` is the authoritative remaining capacity; it is atomically decremented on booking and incremented on cancellation or seat addition.

```sql
CREATE TABLE events (
  id              UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  event_code      VARCHAR(100)   NOT NULL,
  name            VARCHAR(255)   NOT NULL,
  venue           VARCHAR(255)   NOT NULL,
  category        VARCHAR(100)   NOT NULL,
  starts_at_utc   TIMESTAMPTZ    NOT NULL,
  ticket_price_inr NUMERIC(12,2) NOT NULL,
  available_seats INTEGER        NOT NULL,
  created_at      TIMESTAMPTZ    NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ    NOT NULL DEFAULT now(),

  CONSTRAINT events_event_code_unique       UNIQUE  (event_code),
  CONSTRAINT events_ticket_price_non_neg    CHECK   (ticket_price_inr >= 0),
  CONSTRAINT events_available_seats_non_neg CHECK   (available_seats >= 0)
);
```

### 3.3 `bookings`

Stores every booking, confirmed or cancelled. Records are never physically deleted during cancellation.

```sql
CREATE TABLE bookings (
  id               UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID           NOT NULL,
  event_id         UUID           NOT NULL,
  ticket_count     INTEGER        NOT NULL,
  unit_price_inr   NUMERIC(12,2)  NOT NULL,
  total_price_inr  NUMERIC(12,2)  NOT NULL,
  status           VARCHAR(10)    NOT NULL DEFAULT 'confirmed',
  booked_at        TIMESTAMPTZ    NOT NULL DEFAULT now(),
  cancelled_at     TIMESTAMPTZ,

  CONSTRAINT bookings_user_fk
    FOREIGN KEY (user_id)  REFERENCES users(id),
  CONSTRAINT bookings_event_fk
    FOREIGN KEY (event_id) REFERENCES events(id),
  CONSTRAINT bookings_ticket_count_min      CHECK (ticket_count >= 1),
  CONSTRAINT bookings_unit_price_non_neg    CHECK (unit_price_inr >= 0),
  CONSTRAINT bookings_total_price_non_neg   CHECK (total_price_inr >= 0),
  CONSTRAINT bookings_status_check          CHECK (status IN ('confirmed', 'cancelled')),
  CONSTRAINT bookings_cancelled_at_requires_status
    CHECK (cancelled_at IS NULL OR status = 'cancelled')
);
```

---

## 4. Columns and Data Types

### 4.1 `users` columns

| Column | Type | Nullable | Default | Purpose |
|---|---|---|---|---|
| `id` | `UUID` | No | `gen_random_uuid()` | Primary key |
| `name` | `VARCHAR(255)` | No | — | Display name |
| `email` | `VARCHAR(320)` | No | — | Login identity; normalized to lowercase before storage |
| `password_hash` | `VARCHAR(255)` | No | — | Argon2id or bcrypt output; never exposed |
| `role` | `VARCHAR(10)` | No | `'user'` | `'user'` or `'admin'` |
| `created_at` | `TIMESTAMPTZ` | No | `now()` | Account creation instant (UTC) |
| `updated_at` | `TIMESTAMPTZ` | No | `now()` | Last modification instant (UTC) |

**Type rationale — `email VARCHAR(320)`:** RFC 5321 defines a maximum email address length of 320 characters (64 local + 1 `@` + 255 domain). 320 accommodates all valid addresses without over-allocating.

**Type rationale — `password_hash VARCHAR(255)`:** Argon2id output encoded in PHC string format is typically 95–130 characters. bcrypt PHC output is 60 characters. 255 accommodates both and any future algorithm upgrade.

**Type rationale — `role VARCHAR(10)`:** The two role values (`'user'`, `'admin'`) fit comfortably. A PostgreSQL `ENUM` type would be stricter but requires a migration to add values; `VARCHAR` with a `CHECK` constraint is easier to evolve.

### 4.2 `events` columns

| Column | Type | Nullable | Default | Purpose |
|---|---|---|---|---|
| `id` | `UUID` | No | `gen_random_uuid()` | Primary key |
| `event_code` | `VARCHAR(100)` | No | — | Human-readable unique identifier enforced at DB level |
| `name` | `VARCHAR(255)` | No | — | Event display name |
| `venue` | `VARCHAR(255)` | No | — | Location name or address |
| `category` | `VARCHAR(100)` | No | — | e.g. `'concert'`, `'conference'`, `'sports'`, `'theatre'` |
| `starts_at_utc` | `TIMESTAMPTZ` | No | — | Event start instant stored in UTC |
| `ticket_price_inr` | `NUMERIC(12,2)` | No | — | Price per ticket in INR; exact decimal |
| `available_seats` | `INTEGER` | No | — | Remaining bookable capacity; atomically maintained |
| `created_at` | `TIMESTAMPTZ` | No | `now()` | Record creation instant (UTC) |
| `updated_at` | `TIMESTAMPTZ` | No | `now()` | Last modification instant (UTC) |

**Type rationale — `starts_at_utc TIMESTAMPTZ`:** `TIMESTAMPTZ` stores a UTC instant internally regardless of the session timezone. The column name suffix `_utc` makes the storage convention explicit to developers. Display conversion to `Asia/Kolkata` (IST, UTC+5:30) is performed in the application layer. Eligibility checks (`event has not started`) compare `starts_at_utc > NOW()` server-side, using the database clock, never a client-supplied value.

**Type rationale — `ticket_price_inr NUMERIC(12,2)`:** `NUMERIC` is an exact decimal type. `FLOAT` or `DOUBLE PRECISION` must not be used for monetary values because binary floating-point cannot represent many decimal fractions exactly, which causes rounding errors in price calculations. `NUMERIC(12,2)` supports amounts up to `9,999,999,999.99`.

**Type rationale — `available_seats INTEGER`:** Seat counts are whole numbers. `INTEGER` (32-bit signed) supports up to 2,147,483,647, well beyond any realistic event capacity.

**No `total_seats` column:** PRD §5.3 and ARCHITECTURE.md §8.2 require only `available_seats` for the MVP. The `add-seats` endpoint increases `available_seats` directly. Total historical capacity is not a displayed or queryable value in the MVP. Adding `total_seats` would be YAGNI without a PRD requirement.

### 4.3 `bookings` columns

| Column | Type | Nullable | Default | Purpose |
|---|---|---|---|---|
| `id` | `UUID` | No | `gen_random_uuid()` | Primary key |
| `user_id` | `UUID` | No | — | Foreign key to `users.id`; booking owner |
| `event_id` | `UUID` | No | — | Foreign key to `events.id`; booked event |
| `ticket_count` | `INTEGER` | No | — | Number of tickets in this booking |
| `unit_price_inr` | `NUMERIC(12,2)` | No | — | Price per ticket at booking time (snapshot) |
| `total_price_inr` | `NUMERIC(12,2)` | No | — | Pre-calculated total: `unit_price_inr × ticket_count` (snapshot) |
| `status` | `VARCHAR(10)` | No | `'confirmed'` | `'confirmed'` or `'cancelled'` |
| `booked_at` | `TIMESTAMPTZ` | No | `now()` | Booking creation instant (UTC) |
| `cancelled_at` | `TIMESTAMPTZ` | Yes | `NULL` | Cancellation instant (UTC); `NULL` when not cancelled |

**Price snapshot rationale:** PRD §5.6 and §6.3 require the booking total to remain stable if the event price changes later. `unit_price_inr` captures the ticket price read from `events.ticket_price_inr` at the moment of booking within the transaction. `total_price_inr` captures the pre-calculated total. Both are required: `unit_price_inr` supports audit and re-derivation; `total_price_inr` supports display without recalculation.

**`cancelled_at` rationale:** Storing the cancellation timestamp enables audit trails and debugging. The constraint `bookings_cancelled_at_requires_status` enforces that `cancelled_at` is only populated when `status = 'cancelled'`, preventing inconsistent state.

---

## 5. Primary Keys and Foreign Keys

### 5.1 Primary key choice: UUID

All three tables use `UUID` primary keys generated by `gen_random_uuid()` (PostgreSQL's built-in CSPRNG-based UUID v4 generator, available from PostgreSQL 13+ without extension).

**Reasons for UUID over BIGINT/SERIAL:**

- UUIDs are non-sequential, so IDs in URLs do not leak creation order or approximate row counts.
- UUIDs can be generated safely in the application layer before the database insert, simplifying transaction logic.
- UUID values are consistent across environments (development, test, production), making fixtures and test data portable.
- The performance difference between UUID and BIGINT primary keys is negligible at the scale of an MVP assessment.

**Alternative considered:** `BIGSERIAL` / `BIGINT GENERATED ALWAYS AS IDENTITY`. This is a valid choice for simpler key management. The architectural decision is recorded in [Open Questions §19](#19-open-questions-and-technical-decisions).

### 5.2 Foreign keys

| Table | Column | References | On delete behavior |
|---|---|---|---|
| `bookings` | `user_id` | `users(id)` | `RESTRICT` (default) |
| `bookings` | `event_id` | `events(id)` | `RESTRICT` (default) |

**`ON DELETE RESTRICT` for `bookings.user_id`:** Prevents deleting a user who has booking records. User deletion is out of scope for the MVP; `RESTRICT` is the safest default.

**`ON DELETE RESTRICT` for `bookings.event_id`:** This is the safest default and directly addresses PRD §5.4 ("The implementation must not leave bookings or availability data inconsistent") and PRD §17 item 7 ("What happens to bookings when an event is deleted?"). With `RESTRICT`, the application must decide: soft-delete the event, cancel all bookings first, or return an error if confirmed bookings exist. This keeps the database in a known-good state regardless of which business policy is eventually chosen.

> **Decision required (Open Question 1):** The deletion policy for events with confirmed bookings is unresolved. Options are: (a) reject deletion if confirmed bookings exist; (b) cascade-cancel all confirmed bookings before deleting; (c) soft-delete the event (set `is_deleted = true`) and preserve booking records. Until resolved, `ON DELETE RESTRICT` on `bookings.event_id` is the correct default because it prevents silent data loss. See §19.

---

## 6. Entity Relationships

The three entity tables have the following relationships:

```
users ──< bookings >── events
```

- One `user` can have zero or more `bookings`.
- One `event` can have zero or more `bookings`.
- Each `booking` belongs to exactly one `user` and exactly one `event`.
- `users` and `events` have no direct relationship; they are connected only through `bookings`.

**Cardinality detail:**

| Relationship | Cardinality | Enforced by |
|---|---|---|
| `users` → `bookings` | One-to-many | `bookings.user_id` FK |
| `events` → `bookings` | One-to-many | `bookings.event_id` FK |
| `bookings` → `users` | Many-to-one | `bookings.user_id` FK |
| `bookings` → `events` | Many-to-one | `bookings.event_id` FK |

**Multiple bookings per user per event:** The PRD does not explicitly forbid a user from booking the same event more than once (PRD §17 item 9). The schema permits it. This is recorded as an open question.

---

## 7. ER Diagram

```mermaid
erDiagram
    users {
        UUID        id               PK
        VARCHAR     name
        VARCHAR     email            UK
        VARCHAR     password_hash
        VARCHAR     role
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    events {
        UUID        id               PK
        VARCHAR     event_code       UK
        VARCHAR     name
        VARCHAR     venue
        VARCHAR     category
        TIMESTAMPTZ starts_at_utc
        NUMERIC     ticket_price_inr
        INTEGER     available_seats
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    bookings {
        UUID        id               PK
        UUID        user_id          FK
        UUID        event_id         FK
        INTEGER     ticket_count
        NUMERIC     unit_price_inr
        NUMERIC     total_price_inr
        VARCHAR     status
        TIMESTAMPTZ booked_at
        TIMESTAMPTZ cancelled_at
    }

    users  ||--o{ bookings : "places"
    events ||--o{ bookings : "receives"
```

**Reading the diagram:**

- `||` = exactly one (the "one" side of the relationship)
- `o{` = zero or more (the "many" side of the relationship)
- `PK` = primary key, `FK` = foreign key, `UK` = unique key

---

## 8. Unique Constraints and Check Constraints

### 8.1 Unique constraints

| Table | Columns | Constraint name | Purpose |
|---|---|---|---|
| `users` | `(email)` | `users_email_unique` | One account per email address; prevents duplicate registration |
| `events` | `(event_code)` | `events_event_code_unique` | PRD §5.3 and §6.1 require event codes to be unique; enforced at DB level as required by PRD §7.2 |

**Email normalization:** The application must normalize email to lowercase before inserting or querying. The unique constraint is case-sensitive at the PostgreSQL level. Storing a lowercased email ensures `User@Example.com` and `user@example.com` are treated as the same identity.

### 8.2 Check constraints

| Table | Constraint name | Expression | Purpose |
|---|---|---|---|
| `users` | `users_role_check` | `role IN ('user', 'admin')` | Rejects any value outside the two defined roles |
| `events` | `events_ticket_price_non_neg` | `ticket_price_inr >= 0` | PRD §6.1: ticket price must be a valid price value; zero is permitted for free events |
| `events` | `events_available_seats_non_neg` | `available_seats >= 0` | PRD §6.2: available seats must never become negative; this is the last-resort guard after application logic |
| `bookings` | `bookings_ticket_count_min` | `ticket_count >= 1` | PRD §6.2: ticket count must be at least 1 |
| `bookings` | `bookings_unit_price_non_neg` | `unit_price_inr >= 0` | Prevents a negative price snapshot |
| `bookings` | `bookings_total_price_non_neg` | `total_price_inr >= 0` | Prevents a negative total snapshot |
| `bookings` | `bookings_status_check` | `status IN ('confirmed', 'cancelled')` | Rejects any status value outside the two defined values (PRD §5.6) |
| `bookings` | `bookings_cancelled_at_requires_status` | `cancelled_at IS NULL OR status = 'cancelled'` | Prevents a cancellation timestamp existing on a confirmed booking |

**Why not enforce `total_price_inr = unit_price_inr * ticket_count` as a database check constraint?**

PostgreSQL check constraints cannot reference other columns in an expression that includes multiplication in a way that is reliably enforced across all scenarios (the expression is evaluated per-row, but `NUMERIC` multiplication is exact, so `CHECK (total_price_inr = unit_price_inr * ticket_count)` is technically possible). However, ARCHITECTURE.md §8.5 notes this should be enforced "through the service and tests" if the DB constraint is not used. The recommended approach for this MVP is:

- The service calculates `total_price_inr = unit_price_inr * ticket_count` before the insert.
- An integration test verifies the stored total matches the expected calculation.
- The `CHECK (total_price_inr >= 0)` constraint provides a minimum guard.

This avoids a constraint that could fire on legitimate future operations (e.g. free-event bookings with zero price) due to floating-point subtleties. The decision is recorded in Open Questions §19.

---

## 9. Database-Level Validation

Database-level validation is the final enforcement layer. Application code is the first layer; the database is the second. This section documents what the database enforces independently of application logic.

| Rule | Enforcement mechanism |
|---|---|
| Every `users` row has a name, email, and password hash | `NOT NULL` on `name`, `email`, `password_hash` |
| Email is unique across all users | `UNIQUE (email)` constraint |
| Role is `'user'` or `'admin'` | `CHECK (role IN ('user', 'admin'))` |
| Every `events` row has a code, name, venue, category, start time, price, and seat count | `NOT NULL` on all event columns |
| Event code is unique across all events | `UNIQUE (event_code)` constraint |
| Ticket price is non-negative | `CHECK (ticket_price_inr >= 0)` |
| Available seats are non-negative | `CHECK (available_seats >= 0)` |
| Every `bookings` row has a user, event, ticket count, price snapshot, status, and booking time | `NOT NULL` and `DEFAULT` on all booking columns |
| Booking references a valid user | Foreign key `bookings.user_id → users.id` |
| Booking references a valid event | Foreign key `bookings.event_id → events.id` |
| Ticket count is at least 1 | `CHECK (ticket_count >= 1)` |
| Booking status is `'confirmed'` or `'cancelled'` | `CHECK (status IN ('confirmed', 'cancelled'))` |
| Cancellation timestamp only present on cancelled bookings | `CHECK (cancelled_at IS NULL OR status = 'cancelled')` |
| Available seats cannot go below zero | `CHECK (available_seats >= 0)` — fires if the conditional `UPDATE` has a logic bug |

**What the database cannot enforce alone:**

- That `available_seats` decremented by exactly the right amount (application and transaction logic).
- That the event has not started at booking time (application-read of `starts_at_utc` within the transaction).
- That the booking owner matches the cancelling user (application authorization check inside the transaction).
- That `total_price_inr` equals `unit_price_inr × ticket_count` (application calculation before insert).

These are enforced by the booking and cancellation service logic, with integration tests as the verification mechanism.

---

## 10. Indexing Strategy

Indexes are defined based on the actual queries the application issues. Each index below is justified by one or more concrete access patterns.

### 10.1 Implicit indexes (created automatically by PostgreSQL)

| Index | Columns | Created by |
|---|---|---|
| `users_pkey` | `users(id)` | `PRIMARY KEY` |
| `users_email_unique` | `users(email)` | `UNIQUE` constraint |
| `events_pkey` | `events(id)` | `PRIMARY KEY` |
| `events_event_code_unique` | `events(event_code)` | `UNIQUE` constraint |
| `bookings_pkey` | `bookings(id)` | `PRIMARY KEY` |

### 10.2 Explicit indexes

```sql
-- Upcoming-event listing and eligibility checks
-- Query: WHERE starts_at_utc > NOW() ORDER BY starts_at_utc ASC
CREATE INDEX idx_events_starts_at_utc
  ON events (starts_at_utc);

-- Event search filter: category
-- Query: WHERE starts_at_utc > NOW() AND category = $1
CREATE INDEX idx_events_category
  ON events (category);

-- Event search filter: venue (partial text match via ILIKE)
-- A B-tree index on varchar supports equality and prefix matches.
-- Full-text search on venue is not required for the MVP.
CREATE INDEX idx_events_venue
  ON events (venue);

-- Event search filter: price range
-- Query: WHERE ticket_price_inr BETWEEN $1 AND $2
CREATE INDEX idx_events_ticket_price_inr
  ON events (ticket_price_inr);

-- Booking history for a specific user
-- Query: WHERE user_id = $1 ORDER BY booked_at DESC
CREATE INDEX idx_bookings_user_id
  ON bookings (user_id);

-- Event-related booking operations (cancellation seat restore, event deletion check)
-- Query: WHERE event_id = $1
CREATE INDEX idx_bookings_event_id
  ON bookings (event_id);
```

### 10.3 Index rationale by query

| Application query | Index used |
|---|---|
| `GET /api/events` — list upcoming events | `idx_events_starts_at_utc` |
| `GET /api/events/search` — filter by category | `idx_events_category` |
| `GET /api/events/search` — filter by venue | `idx_events_venue` |
| `GET /api/events/search` — filter by price range | `idx_events_ticket_price_inr` |
| `GET /api/events/search` — filter by name (ILIKE) | No dedicated index; `name` is not indexed. Full-text name search using `ILIKE '%term%'` requires a sequential scan at MVP scale. A GIN index on `to_tsvector(name)` can be added if performance degrades — not needed for the MVP. |
| `GET /api/events/search` — filter by date range | `idx_events_starts_at_utc` |
| `GET /api/bookings/me` — user booking history | `idx_bookings_user_id` |
| `POST /api/bookings/:id/cancel` — load booking by ID | `bookings_pkey` |
| `POST /api/bookings/:id/cancel` — load event for lock | `events_pkey` |
| `POST /api/events/:id/book` — update event by ID | `events_pkey` |
| Admin: check for existing bookings before event deletion | `idx_bookings_event_id` |
| Auth: look up user by email at login | `users_email_unique` |

### 10.4 Indexes intentionally omitted

| Column | Reason not indexed |
|---|---|
| `events.name` | MVP name search uses `ILIKE '%term%'` which cannot use a B-tree index. At assessment scale, a sequential scan of the events table is acceptable. Add a GIN full-text index post-MVP if needed. |
| `bookings.status` | Booking status is not filtered in isolation. Status is always filtered together with `user_id` (booking history) or `event_id` (deletion check), which are already indexed. A partial index on `status = 'confirmed'` is a future optimization. |
| `bookings.booked_at` | Booking history is ordered by `booked_at` but filtered by `user_id` first. PostgreSQL will use `idx_bookings_user_id` and sort the small result set without a sort index at MVP scale. |
| `users.role` | Role is checked in JWT claims at the application layer. The database is never queried by role alone in the MVP. |

---

## 11. Data Ownership and Authorization

### 11.1 Who owns each row

| Table | Owner | Access rule |
|---|---|---|
| `users` | The user themselves | A user may read their own record. No user endpoint exposes another user's data. `password_hash` is never returned by any API response. |
| `events` | No individual user; shared public data | Any visitor may read events. Only administrators may create, update, or delete events. |
| `bookings` | The user identified by `bookings.user_id` | A user may read and cancel only their own bookings (`WHERE user_id = authenticated_user_id`). |

### 11.2 Authorization enforcement points

Authorization is enforced at two layers, as required by PRD §4.3 and §6.5.

**Layer 1 — Middleware (request level):**

- `authenticate` middleware verifies the JWT and attaches the authenticated principal (user ID and role) to the request context.
- `requireAdmin` middleware checks the principal role before any administrator-only route handler executes.

**Layer 2 — Service and repository (data level):**

- `GET /api/bookings/me` queries `WHERE user_id = req.user.id`. Even if middleware is bypassed, the query returns only the authenticated user's bookings.
- `POST /api/bookings/:id/cancel` loads the booking within a transaction and checks `booking.user_id === req.user.id` before proceeding. This ownership check occurs inside the transaction lock, as ARCHITECTURE.md §5.5 requires.
- Booking insert always uses the authenticated user ID from the JWT claims, never from the request body.

**What the database enforces for authorization:**

The database enforces referential integrity (a booking must reference a real user and event) and non-negativity constraints. The database does not enforce multi-user ownership isolation directly; that is handled at the query and application layer. Row-Level Security is evaluated in §12.

---

## 12. Row-Level Security (RLS)

**Decision: RLS is not required for this MVP.**

**Reasoning:**

Row-Level Security is a PostgreSQL feature that attaches security policies to tables so that queries automatically filter or block rows based on the connected database role. It is designed for multi-tenant systems where different database users represent different tenants or application users, and where you need the database itself to enforce data isolation even if application queries forget to include ownership filters.

This application uses a single database role (the application service account) for all queries. User identity is stored in JWT claims and passed as a query parameter (`WHERE user_id = $1`). Every query that accesses user-specific data already includes the ownership predicate.

Introducing RLS in this context would require:
- Setting a PostgreSQL session variable for each request (`SET LOCAL app.current_user_id = ...`).
- Defining and maintaining policies on the `bookings` table.
- Testing that the policies behave correctly under transactions.

This adds operational and testing complexity without providing a meaningful security improvement at MVP scale, where the application already enforces ownership checks at the query level and within the cancellation transaction.

**When RLS would become appropriate:** If the application ever allows direct database access by external tools using per-user database credentials, or if the backend becomes multi-tenant with different service accounts per tenant, RLS would be the right control.

**Conclusion:** Do not implement RLS for this MVP. Document and enforce ownership at the query level and within transaction-locked cancellation operations.

---

## 13. Sensitive Data Handling

### 13.1 Passwords

- Passwords are **never stored in plaintext**.
- The application hashes the password using **Argon2id** (preferred) or **bcrypt** before inserting into `users.password_hash`.
- The hash is a one-way function; the original password cannot be recovered from it.
- `password_hash` is **never returned** in any API response, including user profile endpoints, registration responses, or login responses.
- `password_hash` is **never logged**.

### 13.2 Personal information

The only personal data stored is:

| Field | Stored | Purpose | Exposure |
|---|---|---|---|
| `users.name` | Yes | Display name | Returned in user-safe profile responses; not returned with other users' bookings |
| `users.email` | Yes | Login identity | Returned only to the authenticated user; not returned to other users |
| `users.password_hash` | Yes | Authentication | Never returned, never logged |

No phone numbers, physical addresses, payment card details, government IDs, or other sensitive personal data are collected or stored. PRD §16 explicitly excludes payment processing.

### 13.3 JWT and secrets

- `JWT_SECRET` is stored in environment variables only, never in source code, seed files, or logs.
- JWTs contain only the minimum claims: user ID, role, `iat` (issued at), and `exp` (expiration).
- JWTs do not contain the password hash, full user record, or any secret.
- JWTs are transported via secure HTTP-only cookies (recommended) or `Authorization` headers. The choice is an open question (ARCHITECTURE.md §19 item 1).

### 13.4 Monetary data

- `ticket_price_inr`, `unit_price_inr`, and `total_price_inr` are stored as `NUMERIC(12,2)` exact decimal values.
- These are not sensitive in the security sense, but they are business-critical: they must not be altered after a booking is created.
- The `bookings` table has no update path for price columns after creation. Price data in a confirmed booking row is effectively immutable from the application's perspective.

### 13.5 Database credentials

- `DATABASE_URL` is stored in environment variables.
- It is never committed to source control.
- It is never returned in API responses or logged.
- Seed files must not contain production credentials or real user data.

---

## 14. Transaction Management and Concurrency Control

### 14.1 Transaction scope

Two operations in this system require explicit database transactions:

| Operation | Transaction contents |
|---|---|
| **Booking** | Conditional `UPDATE events SET available_seats = available_seats - n WHERE …` + `INSERT INTO bookings` |
| **Cancellation** | `SELECT … FOR UPDATE` on event and booking rows + `UPDATE bookings SET status = 'cancelled'` + `UPDATE events SET available_seats = available_seats + n` |

All other operations (event creation, event update, seat addition, booking history queries) are either single-statement or can be executed as single statements without an explicit transaction.

### 14.2 Booking transaction

```sql
BEGIN;

-- Atomic conditional decrement: succeeds only if the event has not started
-- and enough seats remain. This is the overselling prevention mechanism.
UPDATE events
SET
  available_seats = available_seats - $ticket_count,
  updated_at      = now()
WHERE
  id              = $event_id
  AND starts_at_utc > now()
  AND available_seats >= $ticket_count
RETURNING id, available_seats, ticket_price_inr, starts_at_utc;

-- If 0 rows are returned from the UPDATE, the application determines the reason:
--   • Event not found     → query events by id outside the transaction to distinguish
--   • Event has started   → starts_at_utc <= now()
--   • Insufficient seats  → available_seats < ticket_count
-- Then ROLLBACK and return the appropriate error. No booking is inserted.

-- If 1 row is returned, insert the booking:
INSERT INTO bookings (
  id, user_id, event_id, ticket_count, unit_price_inr, total_price_inr, status, booked_at
) VALUES (
  gen_random_uuid(), $user_id, $event_id, $ticket_count,
  $ticket_price_inr_from_update,          -- price read from the RETURNING clause
  $ticket_price_inr_from_update * $ticket_count,
  'confirmed',
  now()
);

COMMIT;
```

**Why the conditional `UPDATE` approach is correct:**

- It is a single atomic statement. PostgreSQL acquires a row-level lock on the event row for the duration of the update.
- Two concurrent requests for the last 2 seats on a 2-seat event cannot both succeed: whichever request runs the `UPDATE` second will find `available_seats = 0` and return 0 rows.
- No explicit `SELECT … FOR UPDATE` or `SERIALIZABLE` isolation is needed for the booking path.
- `available_seats` is read from the `RETURNING` clause, ensuring the price snapshot comes from the same locked row read as the seat check. This prevents a race where price changes between the read and the update.

### 14.3 Cancellation transaction

```sql
BEGIN;

-- Lock both rows in a consistent order (event first, booking second)
-- to prevent deadlocks if two cancellations on the same event run concurrently.
SELECT id, available_seats FROM events
WHERE id = $event_id
FOR UPDATE;

SELECT id, user_id, event_id, ticket_count, status FROM bookings
WHERE id = $booking_id
FOR UPDATE;

-- Application verifies (inside transaction, after lock):
--   1. booking.user_id = authenticated user id
--   2. booking.status  = 'confirmed'
--   3. event.starts_at_utc > now()
-- If any check fails, ROLLBACK and return the appropriate error.

-- Mark booking cancelled:
UPDATE bookings
SET
  status       = 'cancelled',
  cancelled_at = now()
WHERE id = $booking_id;

-- Restore seats:
UPDATE events
SET
  available_seats = available_seats + $ticket_count,
  updated_at      = now()
WHERE id = $event_id;

COMMIT;
```

**Lock ordering:** Acquiring the event lock before the booking lock is a consistent ordering rule. Because all cancellations lock event first then booking, two concurrent cancellations on different bookings of the same event will not deadlock; they will queue on the event lock. This matches ARCHITECTURE.md §7.4.

### 14.4 Isolation level

The default PostgreSQL isolation level is **Read Committed**. This is sufficient for:

- The booking path: the conditional `UPDATE` is atomic and self-locking.
- The cancellation path: `SELECT … FOR UPDATE` acquires explicit row locks.

`SERIALIZABLE` isolation is not required and would add transaction retry overhead without benefit for these access patterns.

### 14.5 Connection pool and transaction hygiene

- One shared `pg.Pool` instance is used across the backend.
- Transactions check out one client from the pool with `pool.connect()`.
- The client is released in a `finally` block to prevent connection leaks.
- Transaction clients are passed explicitly to repository functions called within a transaction; they never use the pool directly.
- Connection timeouts and pool size limits are configured through environment variables.

### 14.6 Add-seats operation

The `POST /api/events/:id/add-seats` endpoint executes a single atomic statement and does not require an explicit transaction:

```sql
UPDATE events
SET
  available_seats = available_seats + $seats,
  updated_at      = now()
WHERE id = $event_id
RETURNING *;
```

The `CHECK (available_seats >= 0)` constraint ensures the result cannot go negative even if, through a bug, a negative seat count were submitted (the application also validates that `seats > 0` before issuing the query).

---

## 15. Booking and Cancellation Data Integrity

### 15.1 Overselling prevention

| Mechanism | Layer |
|---|---|
| Application validates `ticket_count >= 1` | Application (Zod schema) |
| Application validates `ticket_count <= available_seats` (read from DB, not frontend) | Application (service, before transaction) |
| Conditional `UPDATE … WHERE available_seats >= n` | Database (atomic, inside transaction) |
| `CHECK (available_seats >= 0)` | Database constraint (last resort) |

The `available_seats >= 0` check constraint acts as the last-resort guard. If the conditional update logic has a bug that slips through application validation, the constraint fires and the transaction rolls back rather than storing a negative seat count.

### 15.2 Booking record permanence

- Booking records are **not physically deleted** on cancellation. PRD §5.8 and §6.4 require that the booking record remain available for history.
- Cancellation updates `status` to `'cancelled'` and sets `cancelled_at`.
- The `GET /api/bookings/me` endpoint returns all bookings, filtered by `user_id`. The frontend displays status and conditionally renders the Cancel action.

### 15.3 Event deletion and booking integrity

This is an open question (PRD §17 item 6; ARCHITECTURE.md §19 item 9). The current schema uses `ON DELETE RESTRICT` on `bookings.event_id`. The three viable policies are:

| Policy | Schema change required | Booking record impact |
|---|---|---|
| **Reject** deletion if confirmed bookings exist | None (RESTRICT is current default) | Bookings preserved; event not deleted |
| **Soft-delete** event (add `is_deleted` column) | Add `is_deleted BOOLEAN NOT NULL DEFAULT false` to `events` | Bookings preserved; event hidden from public queries |
| **Hard-delete** event after bulk-cancelling confirmed bookings | Change FK to `ON DELETE CASCADE` or handle in service | Booking status set to `'cancelled'` before deletion |

The soft-delete option (Policy 2) is the safest because it preserves event data for display in booking history without breaking the foreign key. This document recommends it as the default if the question is not otherwise resolved. The final decision must be recorded before implementation.

### 15.4 Atomic seat restoration on cancellation

Seat restoration is performed in the same transaction as the booking status update (§14.3). There is no path in the cancellation flow where the booking status changes without the corresponding seat increment, or vice versa.

The `CHECK (available_seats >= 0)` constraint remains effective after restoration: if, through a bug, `available_seats + ticket_count` were negative (impossible given non-negative inputs), the constraint would fire. In practice, restoring tickets always increases `available_seats`, so the constraint is not triggered by correct cancellations.

### 15.5 Double-cancellation prevention

The `CHECK (status IN ('confirmed', 'cancelled'))` constraint prevents status values outside the allowed set. The `booking.status = 'confirmed'` check inside the cancellation transaction (§14.3) rejects any attempt to cancel a booking that is already `'cancelled'`. This is enforced inside the row lock, so a concurrent double-cancellation attempt will queue on the booking lock and the second attempt will find `status = 'cancelled'` and return an appropriate error.

---

## 16. Migration Strategy

### 16.1 Approach

Schema changes are managed through **versioned SQL migration files** stored in `database/migrations/`. Each file is a plain `.sql` file. The migration runner executes them in version order exactly once per environment.

```text
database/
└── migrations/
    ├── 001_create_users.sql
    ├── 002_create_events.sql
    ├── 003_create_bookings.sql
    └── 004_create_indexes.sql
```

### 16.2 Migration runner options

ARCHITECTURE.md §8.5 specifies "versioned SQL migrations" and leaves the runner choice as an open question (ARCHITECTURE.md §19 item 5). The two viable options for this Node.js stack are:

| Runner | Description | Recommendation |
|---|---|---|
| **`node-pg-migrate`** | A widely used, TypeScript-friendly runner that supports plain SQL files and JavaScript migration modules | Recommended for the MVP |
| **`db-migrate`** | Supports multiple databases and plain SQL; slightly more configuration overhead | Acceptable alternative |
| **Custom script** | A simple Node.js script that reads `.sql` files in order and uses a `schema_migrations` table to track applied migrations | Acceptable for a small assessment but requires manual maintenance |

Regardless of runner, migrations must:
- Run before the application starts in any environment.
- Be idempotent where feasible (use `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`).
- Be checked into version control as source files.
- Never be edited after they have been applied to any shared environment. Changes require a new migration file.

### 16.3 Migration files (illustrative)

**`001_create_users.sql`**
```sql
CREATE TABLE IF NOT EXISTS users (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(255)  NOT NULL,
  email         VARCHAR(320)  NOT NULL,
  password_hash VARCHAR(255)  NOT NULL,
  role          VARCHAR(10)   NOT NULL DEFAULT 'user',
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT users_email_unique UNIQUE (email),
  CONSTRAINT users_role_check   CHECK  (role IN ('user', 'admin'))
);
```

**`002_create_events.sql`**
```sql
CREATE TABLE IF NOT EXISTS events (
  id               UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  event_code       VARCHAR(100)   NOT NULL,
  name             VARCHAR(255)   NOT NULL,
  venue            VARCHAR(255)   NOT NULL,
  category         VARCHAR(100)   NOT NULL,
  starts_at_utc    TIMESTAMPTZ    NOT NULL,
  ticket_price_inr NUMERIC(12,2)  NOT NULL,
  available_seats  INTEGER        NOT NULL,
  created_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),

  CONSTRAINT events_event_code_unique       UNIQUE (event_code),
  CONSTRAINT events_ticket_price_non_neg    CHECK  (ticket_price_inr >= 0),
  CONSTRAINT events_available_seats_non_neg CHECK  (available_seats >= 0)
);
```

**`003_create_bookings.sql`**
```sql
CREATE TABLE IF NOT EXISTS bookings (
  id              UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID           NOT NULL,
  event_id        UUID           NOT NULL,
  ticket_count    INTEGER        NOT NULL,
  unit_price_inr  NUMERIC(12,2)  NOT NULL,
  total_price_inr NUMERIC(12,2)  NOT NULL,
  status          VARCHAR(10)    NOT NULL DEFAULT 'confirmed',
  booked_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),
  cancelled_at    TIMESTAMPTZ,

  CONSTRAINT bookings_user_fk
    FOREIGN KEY (user_id)  REFERENCES users(id),
  CONSTRAINT bookings_event_fk
    FOREIGN KEY (event_id) REFERENCES events(id),
  CONSTRAINT bookings_ticket_count_min             CHECK (ticket_count >= 1),
  CONSTRAINT bookings_unit_price_non_neg           CHECK (unit_price_inr >= 0),
  CONSTRAINT bookings_total_price_non_neg          CHECK (total_price_inr >= 0),
  CONSTRAINT bookings_status_check                 CHECK (status IN ('confirmed', 'cancelled')),
  CONSTRAINT bookings_cancelled_at_requires_status CHECK (cancelled_at IS NULL OR status = 'cancelled')
);
```

**`004_create_indexes.sql`**
```sql
CREATE INDEX IF NOT EXISTS idx_events_starts_at_utc
  ON events (starts_at_utc);

CREATE INDEX IF NOT EXISTS idx_events_category
  ON events (category);

CREATE INDEX IF NOT EXISTS idx_events_venue
  ON events (venue);

CREATE INDEX IF NOT EXISTS idx_events_ticket_price_inr
  ON events (ticket_price_inr);

CREATE INDEX IF NOT EXISTS idx_bookings_user_id
  ON bookings (user_id);

CREATE INDEX IF NOT EXISTS idx_bookings_event_id
  ON bookings (event_id);
```

### 16.4 `updated_at` maintenance

PostgreSQL does not automatically update `updated_at` on row modification. Options:

1. **Application sets `updated_at = now()` in every `UPDATE` statement** — simple, explicit, no trigger needed. Recommended for the MVP.
2. **Database trigger** — a `BEFORE UPDATE` trigger sets `updated_at = now()`. More robust but adds schema complexity.

The recommended approach is option 1 for the MVP; it keeps all logic visible in the SQL that the application issues.

---

## 17. Seed Data Strategy

### 17.1 Seed data categories

| Category | Environment | Purpose |
|---|---|---|
| **Administrator user** | All non-production | One admin account for local development and testing |
| **Sample events** | Development and test | A realistic set of upcoming and past events |
| **Sample bookings** | Development only | Pre-existing bookings for UI development |

### 17.2 Administrator provisioning

PRD §17 item 5 asks how the administrator role is initially assigned. ARCHITECTURE.md §7.5 states: "Seed one administrator only through an explicit, non-public mechanism."

The seed mechanism must:
- Hash the seed admin password before inserting (using the same hash algorithm as the application).
- Never commit real credentials or production passwords.
- Use a placeholder password from an environment variable or `.env.seed` file, not a hardcoded string.

Example seed structure (not containing real credentials):

```sql
-- database/seed/01_admin_user.sql
-- Password must be provided via environment variable SEED_ADMIN_PASSWORD_HASH
-- Run: node database/seed/hash-password.js to generate the hash
INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
VALUES (
  gen_random_uuid(),
  'Admin',
  'admin@example.com',
  :'SEED_ADMIN_PASSWORD_HASH',   -- injected via psql variable substitution
  'admin',
  now(),
  now()
)
ON CONFLICT (email) DO NOTHING;
```

Alternatively, a Node.js seed script can read `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` from environment variables, hash the password at runtime, and insert the user.

### 17.3 Sample events

Sample events must:
- Use future `starts_at_utc` values relative to test execution time (not hardcoded dates that become past events).
- Include at least one event per supported category (`concert`, `conference`, `sports`, `theatre`).
- Include at least one event with low seat availability (≤ 10) to exercise the "Limited availability" display rule.
- Include at least one sold-out event (`available_seats = 0`).
- Include at least one past event to verify it does not appear in upcoming listings.
- Use realistic INR prices formatted with two decimal places.

### 17.4 Seed data isolation

- Seed files for development and test must never be run in production.
- The migration runner and seed runner must be separate scripts with separate invocation commands.
- Test integration fixtures must reset database state between test runs (truncate or use a transaction that rolls back).

---

## 18. Backup and Recovery Considerations

This section documents the backup posture appropriate for the MVP assessment and notes what a production deployment would require.

### 18.1 MVP assessment context

The assessment is a local development environment. No production SLA or recovery objective applies. The database can be recreated from migrations and seed data at any time.

For the assessment, the minimum backup practice is:
- Keep all migration files in version control.
- Keep seed scripts in version control.
- Ensure `docker-compose down -v` followed by `docker-compose up` and `npm run migrate && npm run seed` fully recreates a working database.

### 18.2 Production considerations (not required for MVP)

If the application were deployed to production, the following would apply:

| Consideration | Recommendation |
|---|---|
| **Point-in-time recovery (PITR)** | Enable WAL archiving on the PostgreSQL instance; most managed services (AWS RDS, Supabase, Railway) enable this by default |
| **Automated backups** | Daily automated snapshots with a minimum 7-day retention for a small deployment |
| **Recovery time objective (RTO)** | Undefined for MVP; a production SLA would define this |
| **Recovery point objective (RPO)** | Undefined for MVP; WAL archiving supports near-zero RPO for managed services |
| **Backup encryption** | Use the managed service's encryption at rest; do not store unencrypted backups containing personal data |
| **Backup testing** | Periodically restore from backup to a staging environment to verify recoverability |
| **Connection security** | Use TLS for all PostgreSQL connections; restrict network access to the backend service only |

ARCHITECTURE.md §19 item 8 records "What production backup and recovery objectives are required?" as an open question.

### 18.3 Data that must be recoverable

In order of criticality:

1. **`bookings` table** — contains confirmed booking records with price snapshots. Loss is a business and legal liability.
2. **`users` table** — contains account credentials. Loss requires users to re-register.
3. **`events` table** — contains event data. Loss can be recreated by administrators, but it breaks existing booking records if foreign keys are violated.

---

## 19. Open Questions and Technical Decisions

The following items are unresolved. They affect schema design or implementation behavior and must be decided before or during implementation.

| # | Question | Source | Impact | Recommended default |
|---|---|---|---|---|
| **1** | Should `events` be hard-deleted or soft-deleted when an event has confirmed bookings? If hard-deleted, what happens to those bookings? | PRD §17 items 6–8; ARCHITECTURE.md §19 item 9 | Determines whether to add `is_deleted`/`deleted_at` to `events` and whether to change `ON DELETE RESTRICT` to `ON DELETE CASCADE` or `SET NULL` on `bookings.event_id` | Soft-delete: add `is_deleted BOOLEAN NOT NULL DEFAULT false` and filter `WHERE NOT is_deleted` in public queries. This preserves booking records and event data for history without breaking foreign keys. |
| **2** | May a user create multiple bookings for the same event? | PRD §17 item 9 | Determines whether to add a `UNIQUE (user_id, event_id)` constraint on `bookings`. Currently the schema permits multiple bookings per user per event. | Permit multiple bookings (no constraint). Restrict at the application layer if needed, since the PRD does not forbid it. |
| **3** | Should `PRIMARY KEY` use `UUID` or `BIGINT GENERATED ALWAYS AS IDENTITY`? | ARCHITECTURE.md §8.1 (lists both as options) | Affects join performance, URL opacity, and cross-environment fixture portability. | UUID (`gen_random_uuid()`). UUIDs are non-sequential and appropriate for user-facing IDs. Use BIGINT only if benchmark data justifies the change. |
| **4** | Should `total_price_inr = unit_price_inr * ticket_count` be enforced as a database `CHECK` constraint? | ARCHITECTURE.md §8.5 | Adds DB-level protection but cannot be enforced with standard `CHECK` syntax across columns without a generated column or trigger. | Enforce in the service layer and verify with integration tests. Add a generated column or trigger post-MVP if stricter enforcement is required. |
| **5** | Which migration runner will be used? | ARCHITECTURE.md §19 item 5 | Determines how `database/migrations/` files are executed and tracked. | `node-pg-migrate` for the MVP. It supports plain SQL files, TypeScript, and integrates with the Node.js build scripts. |
| **6** | Should `updated_at` be maintained by application code or by a database trigger? | — | A trigger is more robust but adds schema complexity. Application-managed `updated_at` is simpler and explicit. | Application sets `updated_at = now()` in every `UPDATE` statement. Add a trigger if the update path becomes complex enough that the application approach becomes error-prone. |
| **7** | Should `events.category` be a free-form `VARCHAR` or a constrained `ENUM`/lookup table? | PRD §5.3 lists examples: concert, conference, sports, theatre — but does not state this is exhaustive | A `CHECK` constraint locks the category list at the DB level; a lookup table supports admin-managed categories. | `VARCHAR(100)` with a `CHECK` constraint listing the initial four values. Change to a lookup table when administrators need to manage categories. |
| **8** | Is there a maximum ticket count per booking request or per user per event? | PRD §17 item 10 | Determines whether to add a `CHECK (ticket_count <= some_max)` or application-level cap. | No database-level cap; validate at the application layer with a configurable maximum (e.g. 10 tickets per booking). |
| **9** | What fields are required for registration? | PRD §17 item 1 | Determines `NOT NULL` constraints and length limits on `users.name`. | Minimum: `name`, `email`, `password`. Add `phone` or other fields only if explicitly required. |
| **10** | What password policy must be enforced? | PRD §17 item 2 | Does not affect the schema (passwords are stored as hashes), but affects the application-layer validation rules applied before hashing. | Minimum 8 characters; no DB-level constraint needed since the hash is always stored regardless of original password length. |

---

*This document is consistent with PRD.md (Requirements baseline) and ARCHITECTURE.md as read on the date of authoring. Any change to either source document that affects schema design should trigger a review of the relevant sections here.*
