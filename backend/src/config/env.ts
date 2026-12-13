/**
 * Environment configuration loader.
 *
 * Reads and validates all required environment variables at startup.
 * Fails fast with a clear error if any required variable is missing.
 *
 * Config is computed lazily on first access so that test files that import
 * modules depending on config don't fail unless config is actually read.
 * In production, server.ts accesses config immediately at startup, achieving
 * the same fail-fast behaviour.
 *
 * No other module reads process.env directly — all configuration
 * comes from this module.
 */

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `[Config] Missing required environment variable: ${name}\n` +
        `  Copy backend/.env.example to backend/.env and set all required values.`,
    );
  }
  return value;
}

function optionalEnv(name: string, defaultValue: string): string {
  return process.env[name] ?? defaultValue;
}

function buildConfig(): {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  databaseUrl: string;
  databasePoolMax: number;
  databaseIdleTimeoutMs: number;
  databaseConnectionTimeoutMs: number;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigin: string;
  appTimezone: string;
  appCurrency: string;
  cookieSecure: boolean;
  logLevel: string;
  seedAdminEmail: string;
  seedAdminPassword: string;
} {
  const databaseUrl = requireEnv('DATABASE_URL');
  let parsedDatabaseUrl: URL;
  try {
    parsedDatabaseUrl = new URL(databaseUrl);
  } catch {
    throw new Error('[Config] DATABASE_URL must be a valid PostgreSQL connection URL.');
  }
  if (parsedDatabaseUrl.protocol !== 'postgres:' && parsedDatabaseUrl.protocol !== 'postgresql:') {
    throw new Error('[Config] DATABASE_URL must use the postgres or postgresql protocol.');
  }

  const jwtSecret = requireEnv('JWT_SECRET');
  if (jwtSecret.length < 32) {
    throw new Error('[Config] JWT_SECRET must contain at least 32 characters.');
  }

  const jwtExpiresIn = requireEnv('JWT_EXPIRES_IN');
  if (!/^\d+[smhdw]$/.test(jwtExpiresIn)) {
    throw new Error('[Config] JWT_EXPIRES_IN must be an integer duration such as 7d.');
  }

  const nodeEnv = optionalEnv('NODE_ENV', 'development') as 'development' | 'test' | 'production';
  const cookieSecure =
    optionalEnv('COOKIE_SECURE', nodeEnv === 'production' ? 'true' : 'false') === 'true';
  if (nodeEnv === 'production' && !cookieSecure) {
    throw new Error('[Config] COOKIE_SECURE must be true in production.');
  }

  return {
    nodeEnv,
    port: parseInt(optionalEnv('PORT', '4000'), 10),
    databaseUrl,
    databasePoolMax: positiveIntegerEnv('DATABASE_POOL_MAX', 10),
    databaseIdleTimeoutMs: positiveIntegerEnv('DATABASE_IDLE_TIMEOUT_MS', 30_000),
    databaseConnectionTimeoutMs: positiveIntegerEnv('DATABASE_CONNECTION_TIMEOUT_MS', 5_000),
    jwtSecret,
    jwtExpiresIn,
    corsOrigin: requireEnv('CORS_ORIGIN'),
    appTimezone: optionalEnv('APP_TIMEZONE', 'Asia/Kolkata'),
    appCurrency: optionalEnv('APP_CURRENCY', 'INR'),
    cookieSecure,
    logLevel: optionalEnv('LOG_LEVEL', 'info'),
    seedAdminEmail: optionalEnv('SEED_ADMIN_EMAIL', ''),
    seedAdminPassword: optionalEnv('SEED_ADMIN_PASSWORD', ''),
  } as const;
}

function positiveIntegerEnv(name: string, defaultValue: number): number {
  const rawValue = process.env[name];
  if (rawValue === undefined) return defaultValue;

  const value = Number(rawValue);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`[Config] ${name} must be a positive integer.`);
  }
  return value;
}

type Config = ReturnType<typeof buildConfig>;

let _config: Config | undefined;

export function getConfig(): Config {
  if (!_config) {
    _config = buildConfig();
  }
  return _config;
}

/**
 * Convenience export — equivalent to getConfig().
 * Access any property: config.port, config.jwtSecret, etc.
 *
 * Uses a Proxy so the config object is computed lazily on first property access.
 */
export const config = new Proxy({} as Config, {
  get(_target, prop: string): Config[keyof Config] {
    return getConfig()[prop as keyof Config];
  },
});

export type { Config };
