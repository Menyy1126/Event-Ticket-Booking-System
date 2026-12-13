import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../../src/app';
import { ConflictError, DatabaseError } from '../../../src/shared/errors';

const eventRepositoryMocks = vi.hoisted(() => ({
  listUpcomingEvents: vi.fn(),
  searchUpcomingEvents: vi.fn(),
  findEventById: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
  addSeatsToEvent: vi.fn(),
}));

vi.mock('../../../src/modules/events/events.repository', () => eventRepositoryMocks);
vi.mock('../../../src/modules/auth/auth.repository', () => ({
  createUser: vi.fn(),
  findByEmail: vi.fn(),
}));
vi.mock('../../../src/config/env', () => ({
  config: {
    corsOrigin: 'http://localhost:5173',
    cookieSecure: false,
    jwtSecret: 'unit-test-secret-that-is-long-enough-for-hmac',
    jwtExpiresIn: '7d',
  },
}));
vi.mock('../../../src/infrastructure/db/pool', () => ({
  default: { on: vi.fn(), query: vi.fn() },
  checkDatabaseConnection: vi.fn(),
}));

const event = {
  id: 'b5870234-d55f-4ba4-9ce0-c1d75383ac3e',
  eventCode: 'CONCERT-001',
  name: 'Summer Rock Festival',
  venue: 'Mumbai Grounds',
  category: 'concert',
  startsAtUtc: new Date('2027-08-15T14:00:00.000Z'),
  ticketPriceInr: '1500.00',
  availableSeats: 48,
  createdAt: new Date('2026-07-01T09:00:00.000Z'),
  updatedAt: new Date('2026-07-15T12:00:00.000Z'),
};

afterEach(() => vi.clearAllMocks());

const adminCookie = () =>
  `token=${jwt.sign({ role: 'admin' }, 'unit-test-secret-that-is-long-enough-for-hmac', {
    subject: 'b5870234-d55f-4ba4-9ce0-c1d75383ac3e',
    expiresIn: '1h',
    algorithm: 'HS256',
  })}`;
const userCookie = () =>
  `token=${jwt.sign({ role: 'user' }, 'unit-test-secret-that-is-long-enough-for-hmac', {
    subject: 'b5870234-d55f-4ba4-9ce0-c1d75383ac3e',
    expiresIn: '1h',
    algorithm: 'HS256',
  })}`;
const eventInput = {
  eventCode: 'CONCERT-001',
  name: 'Summer Rock Festival',
  venue: 'Mumbai Grounds',
  category: 'concert',
  startsAtUtc: '2027-08-15T14:00:00.000Z',
  ticketPriceInr: '1500.00',
  availableSeats: 48,
};

describe('public event routes', () => {
  it('returns a paginated upcoming event list without requiring authentication', async () => {
    eventRepositoryMocks.listUpcomingEvents.mockResolvedValueOnce({ events: [event], total: 1 });

    const response = await request(app).get('/api/events');

    expect(response.status).toBe(200);
    expect(response.body.data[0]).toEqual({
      ...event,
      startsAtUtc: event.startsAtUtc.toISOString(),
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
    });
    expect(response.body.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
    expect(eventRepositoryMocks.listUpcomingEvents).toHaveBeenCalledWith(1, 20);
  });

  it('returns an empty paginated list when there are no upcoming events', async () => {
    eventRepositoryMocks.listUpcomingEvents.mockResolvedValueOnce({ events: [], total: 0 });

    const response = await request(app).get('/api/events');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
  });

  it('passes validated filters to public search and returns pagination metadata', async () => {
    eventRepositoryMocks.searchUpcomingEvents.mockResolvedValueOnce({ events: [event], total: 21 });

    const response = await request(app).get('/api/events/search').query({
      name: 'Rock',
      venue: 'Mumbai',
      category: 'concert',
      dateFrom: '2027-08-01T00:00:00.000Z',
      dateTo: '2027-08-31T00:00:00.000Z',
      priceMin: '0.00',
      priceMax: '2000.00',
      page: '2',
      limit: '10',
    });

    expect(response.status).toBe(200);
    expect(response.body.meta).toEqual({ page: 2, limit: 10, total: 21, totalPages: 3 });
    expect(eventRepositoryMocks.searchUpcomingEvents).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Rock',
        venue: 'Mumbai',
        category: 'concert',
        dateFrom: '2027-08-01T00:00:00.000Z',
        dateTo: '2027-08-31T00:00:00.000Z',
        priceMin: '0.00',
        priceMax: '2000.00',
        page: 2,
        limit: 10,
      }),
    );
  });

  it('rejects invalid search filters before querying the database', async () => {
    const response = await request(app).get('/api/events/search').query({
      dateFrom: '2027-09-01T00:00:00.000Z',
      dateTo: '2027-08-01T00:00:00.000Z',
      priceMin: '20.00',
      priceMax: '10.00',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(eventRepositoryMocks.searchUpcomingEvents).not.toHaveBeenCalled();
  });

  it('returns one event by UUID with UTC timestamps', async () => {
    eventRepositoryMocks.findEventById.mockResolvedValueOnce(event);

    const response = await request(app).get(`/api/events/${event.id}`);

    expect(response.status).toBe(200);
    expect(response.body.data.startsAtUtc).toBe(event.startsAtUtc.toISOString());
    expect(eventRepositoryMocks.findEventById).toHaveBeenCalledWith(event.id);
  });

  it('rejects malformed event IDs before querying the database', async () => {
    const response = await request(app).get('/api/events/not-a-uuid');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(eventRepositoryMocks.findEventById).not.toHaveBeenCalled();
  });

  it('returns a not-found response for an unknown event ID', async () => {
    eventRepositoryMocks.findEventById.mockResolvedValueOnce(null);

    const response = await request(app).get(`/api/events/${event.id}`);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('RESOURCE_NOT_FOUND');
  });
});

describe('admin event routes', () => {
  it('allows an admin to add seats and returns the updated event', async () => {
    const updated = { ...event, availableSeats: 98 };
    eventRepositoryMocks.addSeatsToEvent.mockResolvedValueOnce(updated);

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Cookie', adminCookie())
      .send({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.data.availableSeats).toBe(98);
    expect(eventRepositoryMocks.addSeatsToEvent).toHaveBeenCalledWith(event.id, 50);
  });

  it('rejects invalid seat counts before the repository is called', async () => {
    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Cookie', adminCookie())
      .send({ seats: 0 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(eventRepositoryMocks.addSeatsToEvent).not.toHaveBeenCalled();
  });

  it('requires authentication and administrator authorization to add seats', async () => {
    const missingAuth = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 1 });
    const regularUser = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Cookie', userCookie())
      .send({ seats: 1 });

    expect(missingAuth.status).toBe(401);
    expect(regularUser.status).toBe(403);
    expect(eventRepositoryMocks.addSeatsToEvent).not.toHaveBeenCalled();
  });

  it('returns not found when an admin adds seats to a missing event', async () => {
    eventRepositoryMocks.addSeatsToEvent.mockResolvedValueOnce(null);

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Cookie', adminCookie())
      .send({ seats: 3 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('RESOURCE_NOT_FOUND');
  });

  it('allows an admin to create an event', async () => {
    eventRepositoryMocks.createEvent.mockResolvedValueOnce(event);
    const response = await request(app)
      .post('/api/events')
      .set('Cookie', adminCookie())
      .send(eventInput);

    expect(response.status).toBe(201);
    expect(response.body.data.eventCode).toBe(event.eventCode);
    expect(response.body.data.startsAtUtc).toBe(event.startsAtUtc.toISOString());
    expect(eventRepositoryMocks.createEvent).toHaveBeenCalledWith({
      ...eventInput,
      startsAtUtc: eventInput.startsAtUtc,
    });
  });

  it('rejects invalid event data before the repository is called', async () => {
    const response = await request(app)
      .post('/api/events')
      .set('Cookie', adminCookie())
      .send({ ...eventInput, availableSeats: -1 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(eventRepositoryMocks.createEvent).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated event creation', async () => {
    const response = await request(app).post('/api/events').send(eventInput);
    expect(response.status).toBe(401);
    expect(eventRepositoryMocks.createEvent).not.toHaveBeenCalled();
  });

  it('rejects regular users from event management', async () => {
    const response = await request(app)
      .post('/api/events')
      .set('Cookie', userCookie())
      .send(eventInput);
    expect(response.status).toBe(403);
    expect(eventRepositoryMocks.createEvent).not.toHaveBeenCalled();
  });

  it('allows an admin to replace an event and public detail reflects the update', async () => {
    const updated = { ...event, name: 'Updated Festival' };
    eventRepositoryMocks.updateEvent.mockResolvedValueOnce(updated);
    const update = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Cookie', adminCookie())
      .send({ ...eventInput, name: updated.name });

    expect(update.status).toBe(200);
    expect(update.body.data.name).toBe(updated.name);
    eventRepositoryMocks.findEventById.mockResolvedValueOnce(updated);
    const detail = await request(app).get(`/api/events/${event.id}`);
    expect(detail.body.data.name).toBe(updated.name);
    eventRepositoryMocks.listUpcomingEvents.mockResolvedValueOnce({ events: [updated], total: 1 });
    const listing = await request(app).get('/api/events');
    expect(listing.body.data[0].name).toBe(updated.name);
  });

  it('returns 404 when an admin updates a missing event', async () => {
    eventRepositoryMocks.updateEvent.mockResolvedValueOnce(null);
    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Cookie', adminCookie())
      .send(eventInput);
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('RESOURCE_NOT_FOUND');
  });

  it('allows an admin to delete an event and public APIs reflect deletion', async () => {
    eventRepositoryMocks.deleteEvent.mockResolvedValueOnce('deleted');
    const deleted = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Cookie', adminCookie());
    expect(deleted.status).toBe(204);
    eventRepositoryMocks.findEventById.mockResolvedValueOnce(null);
    expect((await request(app).get(`/api/events/${event.id}`)).status).toBe(404);
    eventRepositoryMocks.listUpcomingEvents.mockResolvedValueOnce({ events: [], total: 0 });
    expect((await request(app).get('/api/events')).body.data).toEqual([]);
  });

  it('returns a conflict when booking references prevent event deletion', async () => {
    eventRepositoryMocks.deleteEvent.mockRejectedValueOnce(
      new ConflictError('This event cannot be deleted while bookings reference it.'),
    );
    const response = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Cookie', adminCookie());
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });

  it('returns a safe database error when an event write fails', async () => {
    eventRepositoryMocks.createEvent.mockRejectedValueOnce(new DatabaseError());
    const response = await request(app)
      .post('/api/events')
      .set('Cookie', adminCookie())
      .send(eventInput);
    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('DATABASE_ERROR');
    expect(JSON.stringify(response.body)).not.toContain('secret database detail');
  });
});
