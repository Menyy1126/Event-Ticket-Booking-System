/**
 * Application-wide constants derived from documented business rules.
 * Values here are sourced from PRD.md and API.md — do not change
 * without updating the relevant source document.
 */

/** Default number of results per page for list endpoints (API.md §11.3) */
export const DEFAULT_PAGE_SIZE = 20;

/** Maximum number of results per page for list endpoints (API.md §11.3) */
export const MAX_PAGE_SIZE = 100;

/** Minimum password length (API.md §21 item 4) */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * Limited-availability threshold.
 * Events with available_seats > 0 and <= this value display "Limited availability".
 * Source: PRD.md §6.2, DESIGN.md §6.6
 */
export const LIMITED_AVAILABILITY_THRESHOLD = 10;
