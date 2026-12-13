import { NotFoundError } from '../../shared/errors/index';
import type {
  Event,
  EventListQuery,
  EventMutationInput,
  EventSearchQuery,
  EventPage,
} from './events.types';
import * as eventsRepository from './events.repository';

export async function listUpcoming(query: EventListQuery): Promise<EventPage> {
  const result = await eventsRepository.listUpcomingEvents(query.page, query.limit);
  return toEventPage(result.events, result.total, query.page, query.limit);
}

export async function searchUpcoming(query: EventSearchQuery): Promise<EventPage> {
  const result = await eventsRepository.searchUpcomingEvents(query);
  return toEventPage(result.events, result.total, query.page, query.limit);
}

export async function getById(id: string): Promise<Event> {
  const event = await eventsRepository.findEventById(id);
  if (!event) throw new NotFoundError('Event');
  return event;
}

export function create(input: EventMutationInput): Promise<Event> {
  return eventsRepository.createEvent(input);
}

export async function addSeats(id: string, seats: number): Promise<Event> {
  const event = await eventsRepository.addSeatsToEvent(id, seats);
  if (!event) throw new NotFoundError('Event');
  return event;
}

export async function update(id: string, input: EventMutationInput): Promise<Event> {
  const event = await eventsRepository.updateEvent(id, input);
  if (!event) throw new NotFoundError('Event');
  return event;
}

export async function remove(id: string): Promise<void> {
  const result = await eventsRepository.deleteEvent(id);
  if (result === 'not-found') throw new NotFoundError('Event');
}

function toEventPage(
  events: EventPage['events'],
  total: number,
  page: number,
  limit: number,
): EventPage {
  return {
    events,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
