/**
 * HTTP server entry point.
 *
 * Validates configuration before starting so the application fails fast
 * if any required environment variable is missing. (AGENTS.md §6.4)
 */

// config import triggers fail-fast validation at startup
import { config } from './config/env';
import app from './app';
import { logger } from './infrastructure/logging/logger';

const { port } = config;

app.listen(port, () => {
  logger.info('Backend server started', {
    operation: 'server.start',
    port,
    nodeEnv: config.nodeEnv,
  });
});
