import { describe, expect, it } from 'vitest';
import {
  eventIdParamsSchema,
  eventListQuerySchema,
  eventMutationSchema,
  eventSearchQuerySchema,
} from '../../../src/modules/events/events.schemas';

describe('event request schemas', () => {
  const validEvent = {
    eventCode: ' CODE-1 ',
    name: ' Festival ',
    venue: ' Venue ',
    category: 'concert',
    startsAtUtc: '2027-08-15T14:00:00.000Z',
    ticketPriceInr: '1500.00',
    availableSeats: 0,
  };

  it('trims event text and accepts valid UTC event fields', () => {
    expect(eventMutationSchema.parse(validEvent)).toMatchObject({
      eventCode: 'CODE-1',
      name: 'Festival',
      venue: 'Venue',
    });
  });

  it.each([
    ['empty event code', { ...validEvent, eventCode: ' ' }],
    ['unsupported category', { ...validEvent, category: 'festival' }],
    ['non-UTC timestamp', { ...validEvent, startsAtUtc: '2027-08-15T14:00:00+05:30' }],
    ['negative price', { ...validEvent, ticketPriceInr: '-1.00' }],
    ['out-of-range price', { ...validEvent, ticketPriceInr: '10000000000.00' }],
    ['fractional seat count', { ...validEvent, availableSeats: 1.5 }],
  ])('rejects %s', (_label, input) => {
    expect(eventMutationSchema.safeParse(input).success).toBe(false);
  });

  it('uses documented pagination defaults for the public event list', () => {
    expect(eventListQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
  });

  it('parses search filters and pagination values', () => {
    expect(
      eventSearchQuerySchema.parse({
        name: '  Music  ',
        venue: ' Mumbai ',
        category: 'concert',
        dateFrom: '2026-08-01T00:00:00.000Z',
        dateTo: '2026-08-31T00:00:00.000Z',
        priceMin: '0.00',
        priceMax: '1500.00',
        page: '2',
        limit: '15',
      }),
    ).toEqual({
      name: 'Music',
      venue: 'Mumbai',
      category: 'concert',
      dateFrom: '2026-08-01T00:00:00.000Z',
      dateTo: '2026-08-31T00:00:00.000Z',
      priceMin: '0.00',
      priceMax: '1500.00',
      page: 2,
      limit: 15,
    });
  });

  it('rejects invalid category, dates, and prices', () => {
    expect(() => eventSearchQuerySchema.parse({ category: 'festival' })).toThrow();
    expect(() => eventSearchQuerySchema.parse({ dateFrom: 'tomorrow' })).toThrow();
    expect(() => eventSearchQuerySchema.parse({ priceMin: '-1' })).toThrow();
    expect(() => eventSearchQuerySchema.parse({ priceMax: '1.234' })).toThrow();
  });

  it('rejects inverted date and price ranges', () => {
    expect(() =>
      eventSearchQuerySchema.parse({
        dateFrom: '2026-09-01T00:00:00.000Z',
        dateTo: '2026-08-01T00:00:00.000Z',
      }),
    ).toThrow();
    expect(() => eventSearchQuerySchema.parse({ priceMin: '10', priceMax: '9.99' })).toThrow();
  });

  it('enforces documented pagination bounds', () => {
    expect(() => eventListQuerySchema.parse({ page: '0' })).toThrow();
    expect(() => eventListQuerySchema.parse({ page: '1.5' })).toThrow();
    expect(() => eventSearchQuerySchema.parse({ limit: '101' })).toThrow();
  });

  it('accepts only UUID event identifiers', () => {
    expect(eventIdParamsSchema.parse({ id: 'b5870234-d55f-4ba4-9ce0-c1d75383ac3e' })).toEqual({
      id: 'b5870234-d55f-4ba4-9ce0-c1d75383ac3e',
    });
    expect(() => eventIdParamsSchema.parse({ id: 'not-a-uuid' })).toThrow();
  });
});
