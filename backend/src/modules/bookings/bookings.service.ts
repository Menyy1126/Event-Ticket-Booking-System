import * as bookingsRepository from './bookings.repository';
import type { Booking, BookingHistoryQuery, BookingPage } from './bookings.types';

export function create(eventId: string, userId: string, tickets: number): Promise<Booking> {
  return bookingsRepository.createBooking(eventId, userId, tickets);
}

export async function listMine(userId: string, query: BookingHistoryQuery): Promise<BookingPage> {
  const result = await bookingsRepository.listBookingsForUser(userId, query.page, query.limit);
  return {
    bookings: result.bookings,
    meta: {
      page: query.page,
      limit: query.limit,
      total: result.total,
      totalPages: Math.ceil(result.total / query.limit),
    },
  };
}

export function cancel(bookingId: string, userId: string): Promise<Booking> {
  return bookingsRepository.cancelBooking(bookingId, userId);
}
