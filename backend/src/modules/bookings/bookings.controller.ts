import type { NextFunction, Request, Response } from 'express';
import * as bookingsService from './bookings.service';
import type { Booking, BookingHistoryQuery, BookingResponse } from './bookings.types';

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id: eventId } = req.params as { id: string };
    const { tickets } = req.body as { tickets: number };
    const booking = await bookingsService.create(eventId, req.user!.userId, tickets);
    res.status(201).json({ data: toResponse(booking) });
  } catch (error) {
    next(error);
  }
}

export async function listMine(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await bookingsService.listMine(
      req.user!.userId,
      req.query as unknown as BookingHistoryQuery,
    );
    res.status(200).json({ data: result.bookings.map(toResponse), meta: result.meta });
  } catch (error) {
    next(error);
  }
}

export async function cancel(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params as { id: string };
    const booking = await bookingsService.cancel(id, req.user!.userId);
    res.status(200).json({ data: toResponse(booking) });
  } catch (error) {
    next(error);
  }
}

function toResponse(booking: Booking): BookingResponse {
  return {
    ...booking,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
    event: {
      ...booking.event,
      startsAtUtc: booking.event.startsAtUtc.toISOString(),
    },
  };
}
