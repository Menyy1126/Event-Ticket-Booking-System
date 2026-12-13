import type { EventCategory } from '../events/events.types';
import type { PaginationMeta } from '../../shared/types';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingEvent {
  id: string;
  name: string;
  venue: string;
  category?: EventCategory;
  startsAtUtc: Date;
  availableSeats?: number;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  ticketCount: number;
  unitPriceInr: string;
  totalPriceInr: string;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  event: BookingEvent;
}

export interface BookingPage {
  bookings: Booking[];
  meta: PaginationMeta;
}

export interface BookingHistoryQuery {
  page: number;
  limit: number;
}

export interface BookingResponse extends Omit<Booking, 'bookedAt' | 'cancelledAt' | 'event'> {
  bookedAt: string;
  cancelledAt: string | null;
  event: Omit<BookingEvent, 'startsAtUtc'> & { startsAtUtc: string };
}
