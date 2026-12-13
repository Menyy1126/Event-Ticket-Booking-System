export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAtUtc: string;
  ticketPriceInr: string;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
}

export interface EventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAtUtc: string;
  ticketPriceInr: string;
  availableSeats: number;
}

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  ticketCount: number;
  unitPriceInr: string;
  totalPriceInr: string;
  status: 'confirmed' | 'cancelled';
  bookedAt: string;
  cancelledAt: string | null;
  event: {
    id: string;
    name: string;
    venue: string;
    category?: EventCategory;
    startsAtUtc: string;
    availableSeats?: number;
  };
}
