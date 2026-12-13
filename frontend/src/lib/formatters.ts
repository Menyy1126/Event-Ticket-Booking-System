/**
 * Formatting utilities for prices, dates, and availability.
 *
 * ALL price and date/time formatting must go through these functions.
 * No component file may contain timezone conversion or monetary formatting logic.
 * (AGENTS.md §5.5; DESIGN.md §3.1.1)
 *
 * - Currency: INR with ₹ symbol and Indian number grouping (DESIGN.md §3.1.1)
 * - Timezone: Asia/Kolkata (IST, UTC+5:30) (PRD.md §1 / §7.4)
 * - Availability threshold: PRD.md §6.2 / DESIGN.md §6.6
 */

/** Display timezone for all event dates (PRD.md §1) */
const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Formats a decimal string price as Indian Rupee currency.
 * Input: "1500.00"
 * Output: "₹1,500.00"
 *
 * Uses Indian number grouping (e.g. ₹1,25,000.00).
 */
export function formatCurrencyINR(value: string | number): string {
  const numeric = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(numeric)) return '₹0.00';

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}

/**
 * Formats a UTC ISO 8601 timestamp as a date in IST.
 * Input:  "2026-08-15T14:00:00.000Z"
 * Output: "15 Aug 2026"
 */
export function formatDateIST(utcIso: string): string {
  const date = new Date(utcIso);
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: IST_TIMEZONE,
  }).format(date);
}

/**
 * Formats a UTC ISO 8601 timestamp as a time in IST.
 * Input:  "2026-08-15T14:00:00.000Z"
 * Output: "7:30 PM IST"  (UTC 14:00 = IST 19:30)
 */
export function formatTimeIST(utcIso: string): string {
  const date = new Date(utcIso);
  const time = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: IST_TIMEZONE,
  }).format(date);

  // Append " IST" suffix — Intl.DateTimeFormat may render "IST" or not depending on locale
  // We always append it explicitly for consistency with DESIGN.md §3.1.1
  const normalised = time
    .replace(/\s*(IST|GMT\+5:30)$/i, '')
    .trim()
    .replace(/\b(am|pm)\b/gi, (marker) => marker.toUpperCase());
  return `${normalised} IST`;
}

/**
 * Formats a UTC ISO 8601 timestamp as a combined date and time in IST.
 * Input:  "2026-08-15T14:00:00.000Z"
 * Output: "15 Aug 2026, 7:30 PM IST"
 */
export function formatDateTimeIST(utcIso: string): string {
  return `${formatDateIST(utcIso)}, ${formatTimeIST(utcIso)}`;
}

/** Converts a datetime-local value entered as IST into the UTC instant expected by the API. */
export function istDateTimeInputToUtc(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    throw new Error('Enter a valid event date and time.');
  }
  const date = new Date(`${value}:00+05:30`);
  if (Number.isNaN(date.getTime())) throw new Error('Enter a valid event date and time.');
  return date.toISOString();
}

/** Formats a UTC instant for an IST datetime-local control without using browser timezone. */
export function utcToIstDateTimeInput(value: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values['year']}-${values['month']}-${values['day']}T${values['hour']}:${values['minute']}`;
}

/** Availability display variant type */
export type AvailabilityVariant = 'sold-out' | 'limited' | 'available';

export interface AvailabilityDisplay {
  label: string;
  variant: AvailabilityVariant;
}

/**
 * Returns the correct availability label and variant for a given seat count.
 *
 * Rules (PRD.md §6.2 / DESIGN.md §6.6):
 *   0           → "Sold out"       (sold-out)
 *   1 – 10      → "Limited availability" (limited)
 *   > 10        → numeric count    (available)
 *
 * "Sold out" takes precedence over "Limited availability".
 */
export function getAvailabilityDisplay(availableSeats: number): AvailabilityDisplay {
  if (availableSeats <= 0) {
    return { label: 'Sold out', variant: 'sold-out' };
  }
  if (availableSeats <= 10) {
    return { label: 'Limited availability', variant: 'limited' };
  }
  return { label: String(availableSeats), variant: 'available' };
}
