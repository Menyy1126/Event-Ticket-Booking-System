import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import * as bookingsController from './bookings.controller';
import {
  bookingEventParamsSchema,
  bookingHistoryQuerySchema,
  createBookingBodySchema,
} from './bookings.schemas';

const bookingsRouter = Router();

bookingsRouter.post(
  '/events/:id/book',
  authenticate,
  validate({ params: bookingEventParamsSchema, body: createBookingBodySchema }),
  bookingsController.create,
);
bookingsRouter.get(
  '/bookings/me',
  authenticate,
  validate({ query: bookingHistoryQuerySchema }),
  bookingsController.listMine,
);
bookingsRouter.post(
  '/bookings/:id/cancel',
  authenticate,
  validate({ params: bookingEventParamsSchema }),
  bookingsController.cancel,
);

export default bookingsRouter;
