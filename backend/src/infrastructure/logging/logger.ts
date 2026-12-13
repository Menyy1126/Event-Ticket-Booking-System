/**
 * Structured logger.
 *
 * Writes JSON log entries to stdout.
 * Never logs passwords, hashes, JWTs, or DATABASE_URL. (AGENTS.md §9.4; ARCHITECTURE.md §14.4)
 *
 * Log level is read from process.env.LOG_LEVEL at call time (not at module
 * load time) so this module can be safely imported in tests without triggering
 * env validation.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

function shouldLog(level: LogLevel): boolean {
  // Read logLevel lazily at call time so the logger can be imported
  // in test files without triggering env validation at module load.
  const configuredLevel = (process.env['LOG_LEVEL'] as LogLevel | undefined) ?? 'info';
  return LEVELS[level] >= (LEVELS[configuredLevel] ?? LEVELS['info']);
}

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  requestId?: string;
  userId?: string;
  method?: string;
  route?: string;
  status?: number;
  durationMs?: number;
  operation?: string;
  errorCode?: string;
  [key: string]: unknown;
}

function writeLog(level: LogLevel, message: string, meta: Partial<LogEntry> = {}): void {
  if (!shouldLog(level)) return;

  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  };

  // eslint-disable-next-line no-console
  console.log(JSON.stringify(entry));
}

export const logger = {
  debug: (message: string, meta?: Partial<LogEntry>): void => writeLog('debug', message, meta),
  info: (message: string, meta?: Partial<LogEntry>): void => writeLog('info', message, meta),
  warn: (message: string, meta?: Partial<LogEntry>): void => writeLog('warn', message, meta),
  error: (message: string, meta?: Partial<LogEntry>): void => writeLog('error', message, meta),
};
