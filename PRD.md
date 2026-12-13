# Product Requirements Document

## Event Ticket Booking System

**Assessment:** Incubyte TDD Kata - Event Ticket Booking System  
**Status:** Requirements baseline  
**Document purpose:** Source of truth for implementation, testing, and review

## 1. Product Overview

The Event Ticket Booking System is a full-stack web application for discovering upcoming events, booking tickets, viewing booking history, and cancelling eligible bookings. Administrators can create, update, and delete events, manage ticket availability, and add seats.

The application will be developed using:

- **Frontend:** HTML5, CSS3, React, and Tailwind CSS
- **Backend:** Node.js, TypeScript, and Express
- **Database:** PostgreSQL
- **Authentication:** Role-based token authentication using JWT
- **Currency:** INR (Indian Rupee), displayed with the `₹` symbol and Indian number formatting
- **Time storage:** Event date/time values stored as UTC instants in PostgreSQL
- **Time display:** Event date/time values displayed in the `Asia/Kolkata` timezone (IST)
- **API style:** RESTful HTTP APIs
- **Development approach:** Test-Driven Development using Red-Green-Refactor

The assessment permits Node.js/TypeScript with Express or NestJS, Python with Django/FastAPI, or Ruby with Rails. This PRD records the requested implementation choice as Node.js, TypeScript, and Express.

## 2. Problem Statement

Users need a reliable way to discover and book tickets for upcoming events. Administrators need to manage event information and ticket capacity without creating inconsistent availability or booking records.

The system must protect users and event data, prevent overselling, enforce booking and cancellation rules, and provide clear feedback when an operation cannot be completed.

## 3. Objectives

The system must:

1. Allow users to register and log in.
2. Allow users to browse, search, and filter upcoming events.
3. Allow users to book one or more tickets for eligible events.
4. Prevent booking more tickets than are available.
5. Maintain correct seat availability under concurrent booking attempts.
6. Allow users to view their booking history.
7. Allow users to cancel their own bookings before the event starts.
8. Return cancelled tickets to event availability.
9. Allow administrators to manage events and add seats.
10. Secure protected API endpoints with JWT authentication and role-based authorization.
11. Use PostgreSQL for persistent storage.
12. Demonstrate TDD through meaningful unit and integration tests.

## 4. Target Users and Roles

### 4.1 Unauthenticated Visitor

An individual who can browse, search, filter, and view upcoming event details without logging in. A visitor cannot book tickets, view personal bookings, cancel bookings, or access administrator functions.

### 4.2 Authenticated User

A registered user who can:

- Browse upcoming events.
- Search and filter events.
- View event details.
- Book tickets.
- View their own bookings.
- Cancel their own eligible bookings.

### 4.3 Administrator

An authorized user who can perform all authenticated-user actions and can additionally:

- Create events.
- Update event details.
- Delete events.
- Add seats to events.

The system must not rely only on frontend controls to enforce administrator permissions. The backend must enforce authorization for every protected operation.

## 5. Mandatory Functional Requirements

### 5.1 Authentication

#### Registration

The system must provide:

`POST /api/auth/register`

Registration must allow a user to create an account. The system must validate the supplied data, prevent duplicate accounts according to the chosen unique identity rule, and store credentials securely.

#### Login

The system must provide:

`POST /api/auth/login`

The system must authenticate valid credentials and issue a token-based authenticated session using JWT.

#### Authorization

- Protected endpoints must reject unauthenticated requests.
- Administrator-only endpoints must reject non-administrator users.
- A user must not access another user's bookings.
- Invalid, expired, or missing tokens must be handled with a clear authorization error.

### 5.2 Event Discovery

Event discovery is public. Visitors and authenticated users may browse, search, filter, and view event details without logging in.

The system must provide:

`GET /api/events`

This endpoint must return a list of upcoming events.

The frontend must provide a dashboard or homepage that displays upcoming events.

The system must provide:

`GET /api/events/search`

Search and filtering must support:

- Event name
- Venue
- Category
- Date range
- Price range

The event listing must expose enough information for a user to decide whether to book, including current ticket availability.

Prices in event listings, search results, event details, and booking views must be displayed in INR using the `₹` symbol and Indian number formatting, such as `₹1,25,000.00`.

### 5.3 Event Data

Every event must have:

- Unique event ID
- Unique event code
- Name
- Venue
- Category, such as concert, conference, sports, or theatre
- Date and time
- Ticket price
- Number of seats available

Event start times must be stored as UTC instants and displayed to users in `Asia/Kolkata` (IST). Eligibility checks must compare the current instant with the stored event start instant, not with a client-provided local time.

The event code must be unique. Creating or updating an event with a duplicate event code must be rejected with a clear error.

### 5.4 Event Administration

#### Create Event

The system must provide:

`POST /api/events`

Only administrators may create events.

#### Update Event

The system must provide:

`PUT /api/events/:id`

Only administrators may update event details. Event-code uniqueness must also be enforced during updates.

#### Delete Event

The system must provide:

`DELETE /api/events/:id`

Only administrators may delete events. The implementation must not leave bookings or availability data inconsistent.

#### Add Seats

The system must provide:

`POST /api/events/:id/add-seats`

The request must support a seat count, for example:

```json
{
  "seats": 50
}
```

Only administrators may add seats. The number of seats added must be valid, and the event's available capacity must increase by that amount.

### 5.5 Booking

The system must provide:

`POST /api/events/:id/book`

The request must support a ticket count, for example:

```json
{
  "tickets": 2
}
```

The booking flow must:

1. Require an authenticated user.
2. Confirm that the event exists.
3. Confirm that the event has not started.
4. Validate that the ticket count is a whole number of at least 1.
5. Confirm that the ticket count does not exceed available seats.
6. Create a booking record.
7. Decrease available seats by the booked quantity.
8. Return a clear success response containing the booking result.

Booking requires registration and login. Visitors who select a booking action must be directed to authenticate before the booking request can be submitted.

If any validation fails, the booking must be rejected and available seats must not change.

Booking and seat reduction must be transaction-safe. A successful booking must not be created unless the corresponding seat reduction succeeds.

### 5.6 Booking Records

Every successful booking must store:

- User who made the booking
- Event being booked
- Number of tickets
- Total price
- Ticket price at the time of booking, if needed to preserve the total-price calculation
- Booking date and time
- Status: `confirmed` or `cancelled`

The total price must equal the ticket price at the time of booking multiplied by the number of tickets. Historical booking totals must remain stable if the event price is later changed.

### 5.7 Booking History

The system must provide:

`GET /api/bookings/me`

This endpoint must return the logged-in user's bookings and must not return bookings belonging to another user.

The frontend must provide a **My Bookings** page listing booking details and status.

### 5.8 Cancellation

The system must provide:

`POST /api/bookings/:id/cancel`

Cancellation must:

1. Require an authenticated user.
2. Allow cancellation only by the user who made the booking.
3. Allow cancellation only before the event starts.
4. Reject cancellation of an already-cancelled booking.
5. Mark the booking as `cancelled`.
6. Return the booking's tickets to available seats.
7. Update the booking and event availability atomically.

Cancellation must not be implemented as physical deletion of the booking record unless explicitly approved. The required status values include `confirmed` and `cancelled`, so the booking record should remain available for history.

### 5.9 Frontend Booking Experience

The frontend must:

- Provide registration and login forms.
- Display upcoming events on a dashboard or homepage.
- Provide search and filters.
- Provide a Book action on each event.
- Allow the user to choose the number of tickets.
- Disable or prevent booking when an event is sold out.
- Disable or prevent booking when an event has already started.
- Provide a My Bookings page.
- Provide a Cancel action only when cancellation is allowed.
- Provide administrator forms and controls for event management and adding seats.

## 6. Business Rules, Validations, and Constraints

### 6.1 Event Rules

- Event IDs must be unique.
- Event codes must be unique.
- Duplicate event codes must be rejected on both creation and update.
- Events whose date and time have passed must not be bookable.
- Events whose start time has arrived must not be bookable.
- An upcoming-event listing must not treat past events as upcoming.
- Ticket price must be a valid price value.
- Seat counts must be valid whole-number values.

### 6.2 Ticket Rules

- Ticket count must be a whole number.
- Ticket count must be at least 1.
- Ticket count must not exceed available seats.
- Invalid ticket requests must not change availability.
- Available seats must never become negative.
- A sold-out event must not accept new bookings.
- An event must display `Limited availability` when available seats are greater than 0 and less than or equal to 10.
- An event must display its numeric availability without the `Limited availability` label when more than 10 seats remain.
- An event with 0 available seats must display `Sold out`, not `Limited availability`.
- The same threshold and precedence must be used on event cards, event details, booking screens, and administrator event views.

### 6.3 Booking Rules

- A booking must reference an existing user and event.
- A successful booking must store the user, event, ticket count, total price, timestamp, and status.
- Booking total must use the ticket price at booking time.
- Booking prices and totals must be represented in INR. The stored numeric values must preserve the exact monetary amount used for the booking calculation.
- Booking creation and availability reduction must be atomic.
- Concurrent bookings must not oversell the event.

### 6.4 Cancellation Rules

- Only the booking owner may cancel a booking.
- A booking may be cancelled only before the event starts.
- A cancelled booking cannot be cancelled again.
- Cancellation must restore the exact number of tickets once.
- Cancellation and seat restoration must be atomic.

### 6.5 Authorization Rules

- Registration and login are available to unauthenticated users.
- Event browsing, searching, filtering, and event-detail viewing are public.
- Booking and booking-history access require authentication.
- Event creation, update, deletion, and seat addition require the administrator role.
- Backend authorization is mandatory even if the frontend hides controls.

## 7. Non-Functional Requirements

### 7.1 Security

- Use JWT token-based authentication.
- Store passwords securely using one-way password hashing.
- Never return passwords or password hashes in API responses.
- Validate and authorize every protected request on the backend.
- Prevent users from accessing other users' bookings.
- Protect database operations from injection through parameterized queries or an equivalent safe data-access approach.
- Do not expose secrets in source code or logs.
- Return safe authentication and server errors without leaking sensitive implementation details.

### 7.2 Reliability and Data Integrity

- Use PostgreSQL or another persistent database; an in-memory database is not sufficient for the application.
- Use transactions for booking and cancellation.
- Keep seat availability consistent with booking status.
- Prevent partial updates when a booking or cancellation fails.
- Enforce event-code uniqueness at the database level where possible.

### 7.3 Performance and Concurrency

- The system must remain responsive during normal application use.
- Event search and listing queries must support the required filters.
- Concurrent booking attempts must be handled safely.
- Availability must be checked against current database state, not stale frontend state.

### 7.4 Currency and Time Presentation

- The default application currency is INR (Indian Rupee).
- Prices must display the `₹` symbol.
- Prices must use Indian digit grouping, for example `₹1,25,000.00`.
- Event date and time values must be stored as UTC instants in the database.
- Event dates and times must be displayed in `Asia/Kolkata` (IST).
- Booking eligibility and cancellation eligibility must use the event's UTC start instant compared with the current instant.
- The display format must be consistent across event cards, event details, booking summaries, booking history, and administrator views.

Recommended display format:

- Date: `15 Aug 2026`
- Time: `7:30 PM IST`
- Date and time: `15 Aug 2026, 7:30 PM IST`

The display format is presentation-only. The database and API must retain the unambiguous UTC instant.

### 7.5 Usability and Responsiveness

- The application must be visually appealing and provide a good user experience.
- The UI must be responsive for supported desktop and mobile screen sizes.
- Forms must show clear validation feedback.
- Buttons must communicate unavailable, loading, and completed states.
- Destructive or irreversible actions should provide appropriate confirmation.

### 7.6 Maintainability

- Use clean, readable, maintainable code.
- Follow SOLID principles and other appropriate design practices.
- Use meaningful names and clear module boundaries.
- Add comments only where they clarify non-obvious behavior.
- Keep frontend, API, business logic, and persistence responsibilities appropriately separated.

### 7.7 Accessibility

The frontend should use semantic HTML, labelled form controls, visible focus states, readable validation messages, and accessible status feedback for core flows.

## 8. Pages and Screens

### 8.1 Registration Page

Must include a registration form and validation feedback.

### 8.2 Login Page

Must include a login form and clear invalid-credential feedback.

### 8.3 Event Dashboard or Homepage

Must display upcoming events and provide search and filtering.

### 8.4 Event Details and Booking View

Must display event details, available seats, ticket quantity selection, total price, and the Book action.

The Book action must be disabled or prevented for sold-out or already-started events.

### 8.5 My Bookings Page

Must list the logged-in user's bookings, including status and cancellation actions where eligible.

### 8.6 Administrator Event Management Page

Must provide administrator-only controls for:

- Creating events.
- Updating events.
- Deleting events.
- Adding seats.

### 8.7 Error and Access Screens

The application must provide clear handling for not-found, unauthorized, and forbidden states.

## 9. Loading, Empty, Success, and Error States

### 9.1 Loading States

The frontend must show loading feedback while:

- Events are being loaded.
- Search results are being loaded.
- Event details are being loaded.
- Registration or login is being submitted.
- A booking is being processed.
- A cancellation is being processed.
- An administrator action is being processed.

The relevant action must prevent duplicate submissions while loading.

### 9.2 Empty States

The frontend must handle:

- No upcoming events.
- No events matching the search or filters.
- No booking history.
- No available seats because an event is sold out.
- No administrator-managed events.

Empty states must explain the condition clearly.

### 9.3 Success States

The application must clearly confirm:

- Successful registration.
- Successful login.
- Successful booking.
- Successful cancellation.
- Successful event creation, update, deletion, or seat addition.

### 9.4 Error States

The application must handle and explain, at minimum:

- Invalid registration input.
- Duplicate registration identity.
- Invalid login credentials.
- Missing, invalid, or expired JWT.
- Insufficient permissions.
- Event not found.
- Duplicate event code.
- Invalid event data.
- Invalid ticket count.
- Insufficient available seats.
- Event already started or in the past.
- Booking not found.
- Attempt to cancel another user's booking.
- Attempt to cancel an already-cancelled booking.
- Attempt to cancel after the event starts.
- Network failure.
- Unexpected server failure.

Errors must be clear, safe, and actionable where possible.

## 10. API Requirements

### 10.1 Required Endpoint Summary

| Area | Method | Endpoint | Access |
|---|---|---|---|
| Authentication | POST | `/api/auth/register` | Public |
| Authentication | POST | `/api/auth/login` | Public |
| Events | GET | `/api/events` | Public |
| Events | GET | `/api/events/search` | Public |
| Events | POST | `/api/events` | Administrator |
| Events | PUT | `/api/events/:id` | Administrator |
| Events | DELETE | `/api/events/:id` | Administrator |
| Bookings | POST | `/api/events/:id/book` | Authenticated user |
| Events | POST | `/api/events/:id/add-seats` | Administrator |
| Bookings | GET | `/api/bookings/me` | Authenticated user |
| Bookings | POST | `/api/bookings/:id/cancel` | Booking owner |

### 10.2 API Response Requirements

The API must:

- Use appropriate HTTP status codes.
- Return clear success responses.
- Return clear validation and authorization errors.
- Use a consistent error format.
- Avoid exposing stack traces, credentials, or internal secrets.
- Validate request bodies, query parameters, and route parameters.

The exact response-envelope format is an open question and must be agreed before implementation.

## 11. Data Requirements

### 11.1 User Data

The user record must support:

- Unique identifier.
- User name.
- Email or login identity.
- Secure password representation.
- Role.

### 11.2 Event Data

The event record must support:

- Unique identifier.
- Unique event code.
- Name.
- Venue.
- Category.
- Date and time.
- Ticket price.
- Available seats.

### 11.3 Booking Data

The booking record must support:

- Unique identifier.
- User reference.
- Event reference.
- Ticket count.
- Total price.
- Booking timestamp.
- Status: `confirmed` or `cancelled`.

The stored data must be sufficient to preserve the total price charged at booking time.

### 11.4 Persistence Constraints

- The database must be PostgreSQL or another approved persistent database from the assessment options. The requested implementation is PostgreSQL.
- Relationships between users, events, and bookings must be enforced.
- Event-code uniqueness must be enforced.
- Transaction boundaries must protect booking and cancellation integrity.
- Event start times must be persisted as UTC instants.
- Monetary values must be persisted with exact decimal-safe precision and interpreted as INR.

## 12. Testing Requirements

### 12.1 TDD Process

Development must follow Red-Green-Refactor:

1. Write a failing test.
2. Implement the minimum behavior needed to pass.
3. Refactor while retaining passing tests.

The commit history should make this development pattern clear, especially for backend business logic.

### 12.2 Required Test Coverage Areas

Tests must cover meaningful behavior, including:

- User registration.
- User login.
- JWT authentication.
- Role-based authorization.
- Event creation, update, and deletion.
- Event-code uniqueness.
- Upcoming-event listing.
- Event search and filtering.
- Valid booking.
- Invalid ticket count.
- Ticket count greater than availability.
- Booking of a past or already-started event.
- Booking total-price calculation.
- Seat reduction after booking.
- Transaction failure behavior.
- User booking history isolation.
- Successful cancellation.
- Cancellation ownership.
- Cancellation after event start.
- Duplicate cancellation.
- Seat restoration after cancellation.
- Administrator seat addition.
- Concurrent or race-condition booking behavior where practical.

### 12.3 Test Types

- Unit tests for validation and business rules.
- Backend integration tests for API behavior and database interaction.
- Frontend tests for critical user interactions where appropriate.
- End-to-end coverage for the primary registration, booking, history, cancellation, and administration flows where feasible.

## 13. Mandatory Assessment Deliverables

The completed assessment must include:

1. A public Git repository link or Git bundle link.
2. A comprehensive `README.md` containing:
   - Clear project explanation.
   - Local setup and run instructions for backend and frontend.
   - Screenshots of the application in action.
   - A section titled **My AI Usage**.
3. A test report showing test-suite results.
4. A `prompts/` folder at the repository root containing complete AI chat histories for every AI session used, in the tool's original exported format where possible.

AI chat histories may redact credentials, personal information, and local file paths, but must not be summarized, edited, or converted into a summary.

The repository must be a fresh repository for this kata. Its first commit must be dated after receipt of the assessment and must not reuse or adapt an earlier Incubyte assessment repository.

## 14. AI Usage and Version-Control Requirements

### 14.1 AI Co-Authorship

For every commit that uses an AI tool for boilerplate, tests, debugging, or other development assistance, the commit message must include the AI tool as a co-author using the required Git trailer format:

```text
Co-authored-by: AI Tool Name <AI@users.noreply.github.com>
```

The exact AI tool name and email must be selected according to the assessment submission instructions.

### 14.2 README AI Usage Section

`README.md` must include a section titled **My AI Usage** describing:

- Which AI tools were used.
- How each tool was used.
- How AI affected the development workflow.

The candidate must be prepared to discuss AI usage during the interview.

### 14.3 Git Practices

- Use Git for version control.
- Commit changes frequently.
- Use clear, descriptive commit messages.
- Preserve a commit history that communicates the development journey and TDD progression.

## 15. Optional Features

The following item is optional in the assessment:

- A link to a deployed live application on a platform such as Vercel, Netlify, Heroku, or AWS.

Optional features must not delay or weaken the mandatory requirements.

## 16. Out of Scope Unless Explicitly Approved

The following are not required by the assessment and must not be implemented as assumed scope:

- Payment processing.
- Refund processing.
- Email or SMS notifications.
- QR codes or ticket scanning.
- Assigned seating or visual seat maps.
- Discounts, coupons, or promotional codes.
- Waitlists.
- Reviews or ratings.
- Social sharing.
- Calendar integrations.
- Recurring events.
- Multiple currencies.
- Multi-tenant organization support.
- Native mobile applications.
- External event-provider integrations.

## 17. Open Questions

These items are not defined clearly enough in the supplied requirements and must be resolved before implementation where they affect behavior:

1. What exact fields are required for registration beyond the required ability to register and log in?
2. What password policy must be enforced?
3. Should registration automatically log the user in after successful signup?
4. How should JWTs be stored and invalidated on logout?
5. How is the administrator role initially assigned or provisioned?
6. May an administrator delete an event that has existing confirmed bookings?
7. If deletion is allowed, what happens to those bookings?
8. Should event deletion be permanent or represented by an inactive/archived state?
9. May a user create multiple bookings for the same event?
10. Is there a maximum number of tickets one user may book in one request or for one event?
11. What exact JSON format should all successful and error responses use?
12. Are pagination, sorting, and result-count metadata required for event and booking lists?
13. Are email verification and password-reset flows required?
14. Should administrators be able to view, cancel, or modify customer bookings?
15. Is standard REST refresh sufficient for availability, or is real-time push availability required?
16. What response-time, availability, and load targets must be met beyond functional correctness?
17. Which test framework and test database strategy should be used?
18. What AI tool name and email must be used for the required co-author trailers?
19. What is the exact submission upload link if a Git bundle is selected?

## 18. Definition of Done

The implementation is complete when:

- All mandatory API endpoints exist and enforce their required access rules.
- Registration and login work with JWT authentication.
- Users can browse, search, and filter upcoming events.
- Users can book valid ticket quantities.
- Invalid bookings do not change availability.
- Concurrent booking attempts cannot oversell an event.
- Users can view only their own bookings.
- Eligible bookings can be cancelled exactly once by their owner.
- Cancellation restores the correct number of seats.
- Administrators can create, update, delete, and add seats to events according to the approved deletion policy.
- Duplicate event codes are rejected clearly.
- Loading, empty, success, and error states are handled in the frontend.
- PostgreSQL stores the application's persistent data.
- Unit and integration tests cover the critical business rules.
- TDD evidence is present in the commit history.
- The required README, test report, AI usage documentation, and prompt-history deliverables are present.
- Any remaining open question that affects implementation has been resolved and recorded.
