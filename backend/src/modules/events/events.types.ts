import type { PaginationMeta } from '../../shared/types';

export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export interface EventMutationInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAtUtc: string;
  ticketPriceInr: string;
  availableSeats: number;
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAtUtc: Date;
  ticketPriceInr: string;
  availableSeats: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface EventListQuery {
  page: number;
  limit: number;
}

export interface EventSearchQuery extends EventListQuery {
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: string;
  dateTo?: string;
  priceMin?: string;
  priceMax?: string;
}

export interface EventPage {
  events: Event[];
  meta: PaginationMeta;
}

export interface EventResponse {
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
