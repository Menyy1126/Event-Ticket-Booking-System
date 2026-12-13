/**
 * Unit tests for formatting utilities.
 *
 * Verifies price formatting, IST timezone conversion, and availability display.
 * These are the foundational utility functions used across every feature page.
 * (AGENTS.md §14.2 — formatter tests are explicitly required)
 */

import { describe, it, expect } from 'vitest';
import {
  formatCurrencyINR,
  formatDateIST,
  formatTimeIST,
  formatDateTimeIST,
  getAvailabilityDisplay,
  istDateTimeInputToUtc,
  utcToIstDateTimeInput,
} from './formatters';

describe('formatCurrencyINR', () => {
  it('formats 1500.00 as ₹1,500.00', () => {
    const result = formatCurrencyINR('1500.00');
    expect(result).toContain('1,500');
    expect(result).toContain('₹');
  });

  it('formats 125000.00 with Indian grouping', () => {
    const result = formatCurrencyINR('125000.00');
    // Indian grouping: 1,25,000
    expect(result).toContain('1,25,000');
    expect(result).toContain('₹');
  });

  it('formats zero as ₹0.00', () => {
    const result = formatCurrencyINR('0.00');
    expect(result).toContain('₹');
    expect(result).toContain('0');
  });

  it('accepts a number type', () => {
    const result = formatCurrencyINR(500);
    expect(result).toContain('₹');
  });
});

describe('formatDateIST', () => {
  it('formats UTC timestamp as DD MMM YYYY in IST', () => {
    // UTC 2026-08-15T14:00:00Z = IST 2026-08-15T19:30:00+05:30 → same day
    const result = formatDateIST('2026-08-15T14:00:00.000Z');
    expect(result).toContain('15');
    expect(result).toContain('Aug');
    expect(result).toContain('2026');
  });

  it('accounts for UTC+5:30 offset — UTC midnight becomes previous IST day at 05:30', () => {
    // UTC 2026-08-15T00:00:00Z = IST 2026-08-15T05:30:00 → still 15 Aug
    const result = formatDateIST('2026-08-15T00:00:00.000Z');
    expect(result).toContain('15');
    expect(result).toContain('Aug');
  });
});

describe('formatTimeIST', () => {
  it('converts UTC 14:00 to 7:30 PM IST (UTC+5:30)', () => {
    // 14:00 UTC + 5:30 = 19:30 IST = 7:30 PM
    const result = formatTimeIST('2026-08-15T14:00:00.000Z');
    expect(result).toMatch(/7:30\s*PM\s*IST/i);
  });

  it('always appends IST suffix', () => {
    const result = formatTimeIST('2026-08-15T08:00:00.000Z');
    expect(result).toContain('IST');
  });
});

describe('formatDateTimeIST', () => {
  it('combines date and time with a comma separator', () => {
    const result = formatDateTimeIST('2026-08-15T14:00:00.000Z');
    expect(result).toContain('Aug');
    expect(result).toContain('2026');
    expect(result).toContain('IST');
    expect(result).toContain(',');
  });
});

describe('getAvailabilityDisplay', () => {
  it('returns sold-out when availableSeats is 0', () => {
    const result = getAvailabilityDisplay(0);
    expect(result.label).toBe('Sold out');
    expect(result.variant).toBe('sold-out');
  });

  it('returns sold-out when availableSeats is negative (guard)', () => {
    const result = getAvailabilityDisplay(-1);
    expect(result.variant).toBe('sold-out');
  });

  it('returns limited when availableSeats is 1', () => {
    const result = getAvailabilityDisplay(1);
    expect(result.label).toBe('Limited availability');
    expect(result.variant).toBe('limited');
  });

  it('returns limited when availableSeats is exactly 10 (boundary)', () => {
    // PRD.md §6.2: "less than or equal to 10" → 10 must show Limited availability
    const result = getAvailabilityDisplay(10);
    expect(result.label).toBe('Limited availability');
    expect(result.variant).toBe('limited');
  });

  it('returns available with numeric count when availableSeats is 11', () => {
    // PRD.md §6.2: "more than 10 seats remain" → 11 shows the count
    const result = getAvailabilityDisplay(11);
    expect(result.label).toBe('11');
    expect(result.variant).toBe('available');
  });

  it('returns numeric count for large seat counts', () => {
    const result = getAvailabilityDisplay(500);
    expect(result.label).toBe('500');
    expect(result.variant).toBe('available');
  });
});

describe('event date input conversion', () => {
  it('converts IST date input to the documented UTC instant', () => {
    expect(istDateTimeInputToUtc('2027-08-15T19:30')).toBe('2027-08-15T14:00:00.000Z');
  });

  it('converts UTC event time back to an IST datetime-local value', () => {
    expect(utcToIstDateTimeInput('2027-08-15T14:00:00.000Z')).toBe('2027-08-15T19:30');
  });
});
