import type { NextFunction, Request, Response } from 'express';
import * as eventsService from './events.service';
import type {
  Event,
  EventListQuery,
  EventMutationInput,
  EventResponse,
  EventSearchQuery,
} from './events.types';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await eventsService.listUpcoming(req.query as unknown as EventListQuery);
    res.status(200).json({
      data: result.events.map(toResponseEvent),
      meta: result.meta,
    });
  } catch (error) {
    next(error);
  }
}

export async function search(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await eventsService.searchUpcoming(req.query as unknown as EventSearchQuery);
    res.status(200).json({
      data: result.events.map(toResponseEvent),
      meta: result.meta,
    });
  } catch (error) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params as { id: string };
    const event = await eventsService.getById(id);
    res.status(200).json({ data: toResponseEvent(event) });
  } catch (error) {
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const event = await eventsService.create(req.body as EventMutationInput);
    res.status(201).json({ data: toResponseEvent(event) });
  } catch (error) {
    next(error);
  }
}

export async function addSeats(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params as { id: string };
    const { seats } = req.body as { seats: number };
    const event = await eventsService.addSeats(id, seats);
    res.status(200).json({ data: toResponseEvent(event) });
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params as { id: string };
    const event = await eventsService.update(id, req.body as EventMutationInput);
    res.status(200).json({ data: toResponseEvent(event) });
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params as { id: string };
    await eventsService.remove(id);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}

function toResponseEvent(event: Event): EventResponse {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAtUtc: event.startsAtUtc.toISOString(),
    ticketPriceInr: event.ticketPriceInr,
    availableSeats: event.availableSeats,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}
