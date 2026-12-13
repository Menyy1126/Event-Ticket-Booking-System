import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../../src/app';
import {
  BookingAlreadyCancelledError,
  BookingOwnerError,
  EventAlreadyStartedError,
  InsufficientSeatsError,
  NotFoundError,
} from '../../../src/shared/errors';

const bookingRepositoryMocks = vi.hoisted(() => ({
  createBooking: vi.fn(),
  listBookingsForUser: vi.fn(),
  cancelBooking: vi.fn(),
}));

vi.mock('../../../src/modules/bookings/bookings.repository', () => bookingRepositoryMocks);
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
  default: { on: vi.fn(), query: vi.fn(), connect: vi.fn() },
  checkDatabaseConnection: vi.fn(),
}));

const userId = 'b5870234-d55f-4ba4-9ce0-c1d75383ac3e';
const otherUserId = 'e0e350dd-4103-4319-a37e-01b4cad200ed';
const eventId = '52ba92ae-ab7f-4e7d-b690-8f17759bd5a7';
const bookingId = '2ab0acee-dace-4b71-bf53-836b681aa4df';
const cookieFor = (id = userId) =>
  `token=${jwt.sign({ role: 'user' }, 'unit-test-secret-that-is-long-enough-for-hmac', {
    subject: id,
    expiresIn: '1h',
    algorithm: 'HS256',
  })}`;

const booking = {
  id: bookingId,
  userId,
  eventId,
  ticketCount: 2,
  unitPriceInr: '1499.99',
  totalPriceInr: '2999.98',
  status: 'confirmed',
  bookedAt: new Date('2026-12-01T10:00:00.000Z'),
  cancelledAt: null,
  event: {
    id: eventId,
    name: 'Winter Concert',
    venue: 'Delhi Hall',
    category: 'concert',
    startsAtUtc: new Date('2027-01-01T12:00:00.000Z'),
    availableSeats: 8,
  },
};

afterEach(() => vi.clearAllMocks());

describe('booking routes', () => {
  it('creates an authenticated booking using the server price snapshot', async () => {
    bookingRepositoryMocks.createBooking.mockResolvedValueOnce(booking);
    const response = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Cookie', cookieFor())
      .send({ tickets: 2, userId: otherUserId, price: '0.01', totalPrice: '0.02' });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      id: bookingId,
      userId,
      unitPriceInr: '1499.99',
      totalPriceInr: '2999.98',
      event: { availableSeats: 8 },
    });
    expect(response.body.data.bookedAt).toBe(booking.bookedAt.toISOString());
    expect(bookingRepositoryMocks.createBooking).toHaveBeenCalledWith(eventId, userId, 2);
  });

  it('rejects invalid quantities and event IDs before accessing the repository', async () => {
    const zeroTickets = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Cookie', cookieFor())
      .send({ tickets: 0 });
    const invalidId = await request(app)
      .post('/api/events/not-a-uuid/book')
      .set('Cookie', cookieFor())
      .send({ tickets: 1 });
    const invalidQuantities = await Promise.all(
      [-1, 1.5, 2_147_483_648].map((tickets) =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Cookie', cookieFor())
          .send({ tickets }),
      ),
    );

    expect(zeroTickets.status).toBe(400);
    expect(invalidId.status).toBe(400);
    expect(invalidQuantities.every((response) => response.status === 400)).toBe(true);
    expect(bookingRepositoryMocks.createBooking).not.toHaveBeenCalled();
  });

  it('requires authentication to book tickets', async () => {
    const response = await request(app).post(`/api/events/${eventId}/book`).send({ tickets: 1 });
    expect(response.status).toBe(401);
    expect(bookingRepositoryMocks.createBooking).not.toHaveBeenCalled();
  });

  it('returns not found when the event does not exist', async () => {
    bookingRepositoryMocks.createBooking.mockRejectedValueOnce(new NotFoundError('Event'));
    const response = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Cookie', cookieFor())
      .send({ tickets: 1 });
    expect(response.status).toBe(404);
  });

  it('returns a conflict when the requested seats are unavailable', async () => {
    bookingRepositoryMocks.createBooking.mockRejectedValueOnce(new InsufficientSeatsError());
    const response = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Cookie', cookieFor())
      .send({ tickets: 1 });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');
  });

  it('returns only the authenticated user’s paginated booking history', async () => {
    bookingRepositoryMocks.listBookingsForUser.mockResolvedValueOnce({ bookings: [], total: 0 });
    const response = await request(app)
      .get('/api/bookings/me')
      .set('Cookie', cookieFor())
      .query({ userId: otherUserId });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    expect(bookingRepositoryMocks.listBookingsForUser).toHaveBeenCalledWith(userId, 1, 20);
  });

  it('returns a booking with restored availability after owner cancellation', async () => {
    const cancelled = {
      ...booking,
      status: 'cancelled',
      cancelledAt: new Date('2026-12-02T10:00:00.000Z'),
      event: { ...booking.event, availableSeats: 10 },
    };
    bookingRepositoryMocks.cancelBooking.mockResolvedValueOnce(cancelled);
    const response = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Cookie', cookieFor());
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ status: 'cancelled', ticketCount: 2 });
    expect(response.body.data.cancelledAt).toBe(cancelled.cancelledAt.toISOString());
    expect(response.body.data.event.availableSeats).toBe(10);
    expect(bookingRepositoryMocks.cancelBooking).toHaveBeenCalledWith(bookingId, userId);
  });

  it.each([
    ['another user’s booking', new BookingOwnerError()],
    ['a booking whose event has started', new EventAlreadyStartedError()],
    ['an already-cancelled booking', new BookingAlreadyCancelledError()],
  ])('rejects cancellation of %s', async (_reason, error) => {
    bookingRepositoryMocks.cancelBooking.mockRejectedValueOnce(error);
    const response = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Cookie', cookieFor());
    expect(response.status).toBe(error.statusCode);
    expect(response.body.error.code).toBe(error.code);
  });
});
