/**
 * Express application factory.
 *
 * Registers global middleware in the documented order:
 *   helmet → CORS → body parser → cookie parser → request context → routes → error handler
 *
 * Business routes are mounted here as they are implemented.
 * (ARCHITECTURE.md §4.2; AGENTS.md §10.5)
 */

import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config/env';
import { requestContextMiddleware } from './infrastructure/http/request-context';
import { errorHandler } from './middleware/error-handler';
import { checkDatabaseConnection } from './infrastructure/db/pool';
import { logger } from './infrastructure/logging/logger';
import authRouter from './modules/auth/auth.routes';
import eventsRouter from './modules/events/events.routes';
import bookingsRouter from './modules/bookings/bookings.routes';

const app = express();

// ── Security headers ──────────────────────────────────────────────────────────
app.use(helmet());

// ── CORS — allow only the documented frontend origin ─────────────────────────
app.use(
  cors({
    origin: config.corsOrigin,
    credentials: true, // Required for cookie transport
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

// ── Body parser — 10 KB limit (API.md §16.4) ─────────────────────────────────
app.use(express.json({ limit: '10kb' }));

// ── Cookie parser — required for JWT cookie transport ────────────────────────
app.use(cookieParser());

// ── Request context — attaches requestId to every request ────────────────────
app.use(requestContextMiddleware);

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/health', async (_req, res) => {
  try {
    await checkDatabaseConnection();
    res.status(200).json({ status: 'ok', database: 'ok', timestamp: new Date().toISOString() });
  } catch (error) {
    logger.error('Database health check failed', {
      operation: 'health.database',
      errorCode: error instanceof Error && 'code' in error ? String(error.code) : undefined,
    });
    res.status(503).json({
      status: 'error',
      database: 'unavailable',
      timestamp: new Date().toISOString(),
    });
  }
});

// ── API routes ───────────────────────────────────────────────────────────────
app.use('/api', authRouter);
app.use('/api', eventsRouter);
app.use('/api', bookingsRouter);

// ── Central error handler — MUST be last ──────────────────────────────────────
app.use(errorHandler);

export default app;
