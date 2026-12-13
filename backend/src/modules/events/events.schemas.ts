import { z } from 'zod';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../../config/constants';

const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
};

const eventCategorySchema = z.enum(['concert', 'conference', 'sports', 'theatre']);
const decimalSchema = z
  .string()
  .regex(/^\d{1,10}(\.\d{1,2})?$/, 'Must fit NUMERIC(12,2) and have up to two fractional digits.');

export const eventMutationSchema = z.object({
  eventCode: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(255),
  venue: z.string().trim().min(1).max(255),
  category: eventCategorySchema,
  startsAtUtc: z.string().datetime({ offset: false }),
  ticketPriceInr: decimalSchema,
  availableSeats: z.number().int().min(0),
});

export const eventListQuerySchema = z.object(paginationShape);

export const eventSearchQuerySchema = z
  .object({
    ...paginationShape,
    name: z.string().trim().max(255).optional(),
    venue: z.string().trim().max(255).optional(),
    category: eventCategorySchema.optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    priceMin: decimalSchema.optional(),
    priceMax: decimalSchema.optional(),
  })
  .superRefine((query, context) => {
    if (query.dateFrom && query.dateTo && Date.parse(query.dateFrom) >= Date.parse(query.dateTo)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateFrom'],
        message: 'dateFrom must be before dateTo.',
      });
    }

    if (
      query.priceMin !== undefined &&
      query.priceMax !== undefined &&
      compareDecimalStrings(query.priceMin, query.priceMax) > 0
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['priceMin'],
        message: 'priceMin must be less than or equal to priceMax.',
      });
    }
  });

export const eventIdParamsSchema = z.object({ id: z.string().uuid() });

export const addSeatsBodySchema = z.object({
  seats: z.number().int().min(1),
});

function compareDecimalStrings(left: string, right: string): number {
  const [leftIntegerRaw = '0', leftFractionRaw = ''] = left.split('.');
  const [rightIntegerRaw = '0', rightFractionRaw = ''] = right.split('.');
  const leftInteger = leftIntegerRaw.replace(/^0+(?=\d)/, '');
  const rightInteger = rightIntegerRaw.replace(/^0+(?=\d)/, '');

  if (leftInteger.length !== rightInteger.length) {
    return leftInteger.length > rightInteger.length ? 1 : -1;
  }
  if (leftInteger !== rightInteger) return leftInteger > rightInteger ? 1 : -1;

  const leftFraction = leftFractionRaw.padEnd(2, '0');
  const rightFraction = rightFractionRaw.padEnd(2, '0');
  if (leftFraction === rightFraction) return 0;
  return leftFraction > rightFraction ? 1 : -1;
}
