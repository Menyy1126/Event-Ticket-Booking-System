# Event Ticket Booking System Design System

## 1. Purpose

This document defines the visual and interaction system for the Event Ticket Booking System described in [PRD.md](./PRD.md).

It is a design specification, not an application implementation. It defines how required pages, components, states, and interactions should look and behave while preserving the product requirements in the PRD.

## 2. Design Direction

### 2.1 Product Character

The interface should feel:

- Clear: users can understand event information, availability, and next actions quickly.
- Trustworthy: booking and cancellation outcomes are unambiguous.
- Energetic: the product supports live events without becoming visually noisy.
- Efficient: common journeys require minimal navigation and repeated input.
- Inclusive: accessible contrast, focus, error feedback, and responsive layouts are built into the system.

### 2.2 Visual Concept

Use a clean event-discovery interface with a dark ink foundation, warm neutral surfaces, and Tixora's vivid violet primary accent with a restrained pink accent. Use amber for attention and red for destructive or critical states. Event cards should provide strong hierarchy for event name, date, venue, price, and availability.

The visual system must prioritize readability over decoration. No decorative element may compete with event information or booking actions.

### 2.3 Design Principles

1. **Availability is visible:** seat availability must be easy to find before booking.
2. **Actions are explicit:** primary actions use direct labels such as `Book tickets`, `Cancel booking`, and `Add seats`.
3. **Status is redundant:** status must use text and icon or styling, never color alone.
4. **Errors are recoverable:** explain the problem and the next corrective action.
5. **Progress is preserved:** loading and failed states must not unexpectedly clear user input.
6. **Admin controls are deliberate:** destructive actions require clear confirmation and context.
7. **Responsive by default:** layouts adapt without hiding essential information or actions.

## 3. Design Tokens

Tokens are the shared values that should be used consistently across all pages and components.

### 3.1 Color Tokens

#### Brand and Foundation

| Token | Value | Usage |
|---|---|---|
| `color.ink.950` | `#111827` | Primary text, dark navigation, strong headings |
| `color.ink.700` | `#334155` | Secondary text |
| `color.ink.500` | `#64748B` | Supporting text, placeholders |
| `color.ink.300` | `#E5E7EB` | Borders and dividers |
| `color.ink.100` | `#F1F5F9` | Subtle borders and disabled surfaces |
| `color.canvas` | `#F8F9FC` | Application background |
| `color.surface` | `#FFFFFF` | Cards, forms, dialogs |
| `color.surface.muted` | `#F2F4F7` | Secondary panels and input backgrounds |
| `color.primary.700` | `#6C3DF4` | Primary button, active navigation, links |
| `color.primary.600` | `#5926DD` | Primary hover and interactive emphasis |
| `color.primary.100` | `#F0EBFF` | Primary tint and selected surfaces |
| `color.accent.700` | `#F43F75` | Restrained brand accent |
| `color.accent.100` | `#FFF0F4` | Soft brand accent surface |

#### Semantic States

| Token | Value | Usage |
|---|---|---|
| `color.success.700` | `#15803D` | Confirmed status and success text |
| `color.success.100` | `#F0FDF4` | Success background |
| `color.warning.700` | `#D97706` | Limited availability and warnings |
| `color.warning.100` | `#FFFBEB` | Warning background |
| `color.error.700` | `#DC2626` | Validation errors and destructive actions |
| `color.error.100` | `#FEF2F2` | Error background |
| `color.info.700` | `#175CD3` | Informational messages |
| `color.info.100` | `#EFF8FF` | Informational background |

Color requirements:

- Text and controls must meet accessible contrast requirements.
- Do not communicate availability, booking status, or errors using color alone.
- Destructive actions use `color.error.700` only when the action is destructive; ordinary secondary actions remain neutral.

### 3.1.1 Currency and Time Presentation

- The application currency is INR (Indian Rupee).
- Display all prices with the `₹` symbol and Indian number formatting.
- Use two decimal places for monetary values, for example `₹1,25,000.00`.
- Store event date/time values as UTC instants in the database and API data model.
- Display event dates and times in `Asia/Kolkata` (IST).
- Use the following display formats consistently:
  - Date: `15 Aug 2026`
  - Time: `7:30 PM IST`
  - Date and time: `15 Aug 2026, 7:30 PM IST`
- Booking and cancellation eligibility messages must be based on the event's actual start instant, not on a client-local comparison.
- Apply the same price and time formatting to event cards, event details, booking summaries, booking history, and administrator views.

### 3.2 Typography

Use a system-first sans-serif stack for fast loading and consistent rendering:

```text
Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif
```

| Token | Size | Line height | Weight | Usage |
|---|---:|---:|---:|---|
| `type.display` | 40 px | 48 px | 700 | Large page introductions, desktop only |
| `type.heading-xl` | 32 px | 40 px | 700 | Major page headings |
| `type.heading-lg` | 24 px | 32 px | 700 | Section headings and event names |
| `type.heading-md` | 20 px | 28 px | 600 | Card headings and dialog titles |
| `type.body-lg` | 18 px | 28 px | 400 | Prominent supporting copy |
| `type.body` | 16 px | 24 px | 400 | Default body text and form labels |
| `type.body-sm` | 14 px | 20 px | 400 | Metadata and supporting text |
| `type.label` | 14 px | 20 px | 600 | Form labels and button text |
| `type.caption` | 12 px | 16 px | 500 | Compact status and helper text |

Typography rules:

- Use sentence case for headings, buttons, labels, and statuses.
- Use tabular or right-aligned numerals for prices and ticket counts where possible.
- Do not use all caps for core navigation or action labels.
- Keep body text measure between approximately 45 and 80 characters where practical.

### 3.3 Spacing

Use a 4 px base unit.

| Token | Value | Typical usage |
|---|---:|---|
| `space.1` | 4 px | Icon-to-label gap, tight inline spacing |
| `space.2` | 8 px | Compact control spacing |
| `space.3` | 12 px | Metadata groups |
| `space.4` | 16 px | Default component padding |
| `space.5` | 20 px | Form control groups |
| `space.6` | 24 px | Card padding, section gaps |
| `space.8` | 32 px | Major component separation |
| `space.10` | 40 px | Page section spacing |
| `space.12` | 48 px | Large layout spacing |
| `space.16` | 64 px | Desktop page rhythm |

### 3.4 Borders, Radius, and Shadows

| Token | Value | Usage |
|---|---|---|
| `radius.sm` | 6 px | Inputs, compact badges |
| `radius.md` | 10 px | Buttons, cards, standard controls |
| `radius.lg` | 16 px | Feature cards, dialogs, prominent panels |
| `radius.full` | 9999 px | Pills and circular icon controls |
| `border.default` | 1 px solid `#D0D5DD` | Inputs and card boundaries |
| `shadow.sm` | `0 1px 2px rgba(16,24,40,.05)` | Cards and controls |
| `shadow.md` | `0 8px 24px rgba(16,24,40,.10)` | Dialogs and elevated panels |

Use borders for structure and shadows sparingly for hierarchy. Avoid heavy shadows around every card.

## 4. Layout System

### 4.1 Page Frame

- Application background: `color.canvas`.
- Desktop content max width: 1200 px.
- Wide-screen horizontal page padding: 32 px.
- Tablet horizontal page padding: 24 px.
- Mobile horizontal page padding: 16 px.
- Main content top spacing must account for the fixed or sticky header if one is used.

### 4.2 Grid

- Use a 12-column grid on desktop.
- Use a 6-column grid on tablet when useful.
- Use a single-column flow on mobile.
- Event cards may use a responsive grid that shows three columns on wide desktop, two on tablet, and one on mobile.
- The event-list layout must remain readable when event names, venues, or categories vary in length.

### 4.3 Responsive Breakpoints

These breakpoints define layout transitions, not device-specific guarantees:

| Name | Width | Behavior |
|---|---:|---|
| `mobile` | Below 640 px | Single-column layout, stacked actions |
| `tablet` | 640-1023 px | Compact two-column layouts where appropriate |
| `desktop` | 1024 px and above | Full navigation, multi-column grids |
| `wide` | 1280 px and above | Increased whitespace within the same max-width frame |

Responsive rules:

- Do not hide booking, cancellation, authentication, or availability information on smaller screens.
- Convert horizontal filter bars into stacked or collapsible controls on mobile.
- Keep primary actions full-width or comfortably tappable on mobile.
- Preserve minimum touch target size of 44 by 44 px.

## 5. Navigation and Information Architecture

### 5.1 Primary Navigation

Authenticated navigation should include:

- Events
- My Bookings
- User identity or account menu
- Log out

Administrator navigation should additionally include:

- Manage Events

Unauthenticated navigation should include:

- Events
- Log in
- Register

Visitors may browse, search, filter, and view event details without logging in. Booking actions must route visitors to registration or login before submission. Personal bookings, cancellation, and all administrator functions require authentication.

The navigation must not expose administrator destinations as functional options to visitors or registered non-administrators.

### 5.2 Navigation Behavior

- The current destination must have a visible active state.
- Navigation labels must remain understandable without icons.
- On mobile, use a compact menu or bottom navigation only if all required destinations remain discoverable.
- After login, return the user to the intended protected destination when safe and appropriate.
- After logout, remove authenticated navigation and return to a public state.

## 6. Component System

### 6.1 Buttons

#### Primary Button

Use for the most important action in a view, such as `Book tickets`, `Log in`, `Register`, or `Create event`.

- Background: `color.primary.700`.
- Text: white.
- Hover: `color.primary.600`.
- Focus: visible 2 px focus ring with sufficient contrast.
- Disabled: muted background and disabled cursor; retain readable text.

#### Secondary Button

Use for supporting actions such as `Search`, `Edit`, or `Add seats` when a primary action is already present.

- White or surface background.
- Ink text.
- Default border.
- Primary-tinted hover surface.

#### Destructive Button

Use for delete or cancellation only when the action is confirmed and clearly labelled.

- Use error styling.
- Do not style ordinary navigation or neutral actions as destructive.
- Require confirmation for event deletion.

#### Button States

Every button that triggers an asynchronous operation must support:

- Default.
- Hover.
- Focus-visible.
- Pressed.
- Disabled.
- Loading.
- Success feedback after completion where useful.

Loading buttons must preserve their width and show a spinner or progress indicator with an accessible label.

### 6.2 Links

- Use primary color for inline links.
- Underline links when they appear within body copy.
- Do not make non-interactive text look like a link.
- Provide a visible hover and focus state.

### 6.3 Form Controls

Inputs, selects, date controls, and number controls must share:

- Height: 44 px minimum.
- Horizontal padding: 12 px.
- Border radius: `radius.md`.
- Label above the control.
- Helper text below the control when needed.
- Error text below the control when invalid.
- Focus ring that is visible against both light and dark surfaces.

Form control states:

- Default.
- Hover.
- Focus-visible.
- Filled.
- Disabled.
- Read-only where applicable.
- Invalid.
- Valid, only when positive confirmation adds value.

Use native or accessible controls for date, price, and ticket-count inputs. Ticket quantity must clearly communicate that it accepts whole numbers of at least 1.

### 6.4 Search and Filters

The event search area must support:

- Event name search.
- Venue search.
- Category selection.
- Date range.
- Price range.

Design behavior:

- Place search and filters near the event-list heading.
- Show active filters as removable chips or clearly selected controls.
- Provide a `Clear filters` action when filters are active.
- Preserve filter values while results load.
- Show the empty state when no results match.
- On mobile, use a filter panel or stacked controls with a clear apply action if immediate filtering is not practical.

### 6.5 Event Card

An event card must show, at minimum:

- Event name.
- Category.
- Date and time.
- Venue.
- Ticket price.
- Available seats or sold-out status.
- A clear view or booking action.

Recommended hierarchy:

1. Category and availability status.
2. Event name.
3. Date and time.
4. Venue.
5. Price and availability detail.
6. Primary action.

Cards must maintain equal visual rhythm even when content lengths vary. Avoid hiding essential details behind hover-only interactions.

### 6.6 Availability Indicator

Availability must be represented through text and, optionally, a progress or status visual:

- `Sold out` when available seats equal zero.
- `Limited availability` when available seats are greater than zero and less than or equal to 10.
- Numeric availability without the `Limited availability` label when more than 10 seats remain.

The threshold is based only on the current remaining available ticket count. `Sold out` takes precedence over `Limited availability`. Use this same rule on event cards, event details, booking screens, and administrator event views.

### 6.7 Status Badge

Use compact badges for:

- `Confirmed`.
- `Cancelled`.
- `Sold out`.
- `Limited availability`.

Badge requirements:

- Include readable text.
- Use semantic tint backgrounds.
- Do not rely on color alone.
- Keep labels short and sentence case.

### 6.8 Booking Summary

The booking summary must make the transaction understandable before submission:

- Event name.
- Event date and time.
- Venue.
- Ticket quantity.
- Price per ticket.
- Total price.
- Current availability context.
- Primary booking action.

On mobile, the summary may become a stacked panel. The total price should be visually prominent but not misleadingly larger than the event name.

### 6.9 Booking Row or Booking Card

Each booking-history item must show:

- Event name.
- Event date and time.
- Venue.
- Ticket count.
- Total price.
- Booking date and time.
- Status.
- Cancel action only when cancellation is allowed.

Cancelled bookings must remain visible in history and must be visually distinct without appearing as an active transaction.

### 6.10 Toast and Inline Feedback

Use inline feedback for field-specific problems and page-level banners or toasts for operation results.

- Booking success should be visible near the booking context and optionally announced as a toast.
- Cancellation success should update the booking status and availability context.
- Server and network failures should remain visible long enough to understand and retry.
- Toasts must not be the only place where critical information appears.

### 6.11 Modal and Confirmation Dialog

Use a dialog for event deletion and any other action that may be difficult to undo.

Dialog structure:

1. Clear title.
2. Short explanation of the consequence.
3. Primary or destructive confirmation action.
4. Secondary cancel action.
5. Close control with accessible name.

The dialog must trap focus while open, close safely, and return focus to the triggering control.

### 6.12 Data Table

The administrator event-management view may use a table on desktop and stacked cards on mobile.

Required table behavior:

- Clear column headings.
- Visible action grouping.
- Adequate spacing for event names and venues.
- No reliance on hover to discover actions.
- Horizontal scrolling or card transformation on narrow screens.

## 7. Page Design Specifications

### 7.1 Registration Page

Layout:

- Centered authentication panel on the application canvas.
- Clear page title and short supporting description.
- Form controls with labels and inline errors.
- Primary `Register` action.
- Secondary link to login.

States:

- Initial form.
- Submitting.
- Validation error.
- Duplicate registration identity error.
- Successful registration.
- Unexpected server or network error.

### 7.2 Login Page

Layout:

- Same authentication-panel structure as registration.
- Primary `Log in` action.
- Secondary link to registration.

States:

- Initial form.
- Submitting.
- Invalid credentials.
- Missing or invalid form fields.
- Successful authentication.
- Unexpected server or network error.

### 7.3 Event Dashboard or Homepage

Layout:

- Header with navigation and authentication actions.
- Page introduction with a concise event-discovery message.
- Search and filter region.
- Event result count when available.
- Responsive event-card grid.

The page must prioritize event discovery and make current availability visible before a user opens the details view.

### 7.4 Event Details and Booking View

Layout:

- Event information panel.
- Booking panel adjacent to the event details on desktop.
- Stacked event information and booking panel on mobile.
- Ticket quantity control and total-price summary.

Unavailable behavior:

- Sold-out event: show `Sold out`; disable or prevent booking.
- Started event: show `Event has started`; disable or prevent booking.
- Not found: show a clear not-found state with a link back to events.
- Unauthenticated visitor: show the booking action, but route to registration or login before submitting a booking.

### 7.5 My Bookings Page

Layout:

- Page heading and short explanation.
- Booking list grouped or sorted by event date, subject to the approved product behavior.
- Status badge on every booking.
- Cancellation action only when allowed.

The page must distinguish an empty booking history from a failed request.

### 7.6 Administrator Event Management

Layout:

- Admin-only page heading.
- Primary `Create event` action.
- Event list or table.
- Contextual actions for edit, delete, and add seats.
- Clear feedback after every successful or failed operation.

Create and edit forms must visibly separate event identity, event timing, pricing, and capacity fields without adding fields not required by the PRD.

## 8. Interaction Patterns

### 8.1 Booking Interaction

1. User selects a ticket count.
2. The interface validates the count locally for immediate feedback.
3. The interface displays the calculated total.
4. User submits the booking.
5. The booking action enters a loading state.
6. The backend remains the authority for final availability validation.
7. On success, show confirmation and current booking details.
8. On failure, preserve the selected quantity and explain the reason.

### 8.2 Cancellation Interaction

1. User selects `Cancel` on an eligible confirmed booking.
2. The interface confirms the action if the product flow requires confirmation.
3. The action enters a loading state.
4. On success, update the booking to `Cancelled` and refresh the relevant availability information.
5. On failure, keep the confirmed state visible and explain the reason.

### 8.3 Admin Deletion Interaction

1. User selects delete for an event.
2. The interface opens a confirmation dialog with the event name.
3. The dialog explains that the action may affect event availability and associated records.
4. User confirms or cancels.
5. The action enters a loading state.
6. On failure, keep the event visible and show the server-provided error.

## 9. Loading, Empty, Error, and Success Visuals

### 9.1 Loading

- Use skeleton cards for initial event-list loading when the layout is known.
- Use inline spinners for button actions.
- Keep headings and page structure visible during loading.
- Do not show a misleading empty state while data is still loading.

### 9.2 Empty

Empty states must include:

- A concise title.
- A brief explanation.
- A relevant next action, such as `Clear filters` or `Browse events`, when available.

### 9.3 Error

Error states must include:

- What failed.
- What the user can do next.
- A retry action when retrying is meaningful.

Use field-level errors for validation and page-level feedback for request or server failures.

### 9.4 Success

Success feedback must be specific:

- `Booking confirmed` rather than `Success`.
- `Booking cancelled` rather than `Updated`.
- `Event created` rather than `Saved`.

## 10. Accessibility Requirements

- Use semantic HTML landmarks such as header, navigation, main, form, and footer where appropriate.
- Every form control must have a visible or programmatically associated label.
- Every icon-only control must have an accessible name.
- Keyboard users must be able to reach and operate every action.
- Focus must remain visible and must not be hidden by sticky layout elements.
- Dialogs must manage focus correctly.
- Validation errors must be associated with their inputs.
- Loading and asynchronous result messages should be announced using an appropriate live-region pattern.
- Color must not be the only indicator of status or errors.
- Content must remain usable at increased text size and on narrow screens.
- Use sufficient contrast for text, controls, focus indicators, and status badges.

## 11. Content and Voice

### 11.1 Voice

Use language that is direct, calm, and specific. Avoid technical error messages and blame-oriented language.

### 11.2 Labels and Action Copy

Preferred labels:

- `Browse events`
- `Search events`
- `Book tickets`
- `View details`
- `My bookings`
- `Cancel booking`
- `Create event`
- `Edit event`
- `Delete event`
- `Add seats`
- `Clear filters`
- `Try again`

### 11.3 Required Status Copy

Use consistent status wording:

- `Confirmed`
- `Cancelled`
- `Sold out`
- `Event has started`
- `Limited availability`

Do not use ambiguous labels such as `Done`, `Unavailable`, or `Processed` when a more specific status is available.

## 12. Motion and Feedback

- Use short transitions for hover, focus, expansion, and dialog appearance.
- Avoid animation that delays booking or administrative actions.
- Respect reduced-motion preferences.
- Loading indicators must communicate progress without excessive movement.
- Do not use celebratory animation for routine actions if it distracts from confirmation details.

## 13. Iconography and Imagery

- Use one consistent outline or filled icon style throughout the application.
- Icons must support text, not replace required text labels.
- Recommended semantic icons include calendar, location, ticket, users/seats, search, edit, delete, plus, check, warning, and error.
- Do not introduce event imagery as a required data field because the PRD does not define image data.
- If imagery is added later, it must not reduce the visibility of event name, date, venue, price, or availability.

## 14. Design QA Checklist

Before considering a screen complete, verify:

- The screen maps to a requirement in [PRD.md](./PRD.md).
- Primary and secondary actions are visually distinct.
- Availability is visible before booking.
- Sold-out and started-event states prevent booking.
- Booking and cancellation states are clear.
- Validation errors appear near the relevant control.
- Loading states prevent duplicate submissions.
- Empty states are distinct from errors.
- Administrator-only actions are not exposed as usable controls to other roles.
- The layout works at mobile, tablet, and desktop widths.
- Keyboard focus is visible.
- Text and controls have sufficient contrast.
- No status depends on color alone.
- Destructive actions have appropriate confirmation.
- The design does not introduce unsupported product behavior.

## 15. Open Design Decisions

The following design decisions depend on unresolved product questions in the PRD:

1. JWT storage and logout behavior affect session-expired and authentication-transition screens.
2. The administrator provisioning process affects how administrator navigation is exposed.
3. The event-deletion policy affects confirmation-dialog copy and booking-history behavior.
4. The exact API response format affects frontend error and success rendering.
5. Pagination and sorting decisions affect event-list and booking-list controls.
6. Real-time availability requirements affect refresh indicators and stale-availability messaging.

Until these decisions are approved, the design should use the neutral states and wording specified in this document without adding new product rules.
