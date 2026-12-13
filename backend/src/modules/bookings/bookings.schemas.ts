import { z } from 'zod';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../../config/constants';

const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
};

export const bookingEventParamsSchema = z.object({ id: z.string().uuid() });

export const createBookingBodySchema = z.object({
  tickets: z.number().int().min(1).max(2_147_483_647),
});

export const bookingHistoryQuerySchema = z.object(paginationShape);
