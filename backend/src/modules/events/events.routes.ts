import { Router } from 'express';
import { validate } from '../../middleware/validate';
import { authenticate } from '../../middleware/authenticate';
import { requireAdmin } from '../../middleware/authorize-admin';
import * as eventsController from './events.controller';
import {
  eventIdParamsSchema,
  eventListQuerySchema,
  eventMutationSchema,
  eventSearchQuerySchema,
  addSeatsBodySchema,
} from './events.schemas';

const eventsRouter = Router();

eventsRouter.get(
  '/events/search',
  validate({ query: eventSearchQuerySchema }),
  eventsController.search,
);
eventsRouter.get('/events', validate({ query: eventListQuerySchema }), eventsController.list);
eventsRouter.post(
  '/events',
  authenticate,
  requireAdmin,
  validate({ body: eventMutationSchema }),
  eventsController.create,
);
eventsRouter.post(
  '/events/:id/add-seats',
  authenticate,
  requireAdmin,
  validate({ params: eventIdParamsSchema, body: addSeatsBodySchema }),
  eventsController.addSeats,
);
eventsRouter.put(
  '/events/:id',
  authenticate,
  requireAdmin,
  validate({ params: eventIdParamsSchema, body: eventMutationSchema }),
  eventsController.update,
);
eventsRouter.delete(
  '/events/:id',
  authenticate,
  requireAdmin,
  validate({ params: eventIdParamsSchema }),
  eventsController.remove,
);
eventsRouter.get(
  '/events/:id',
  validate({ params: eventIdParamsSchema }),
  eventsController.getById,
);

export default eventsRouter;
