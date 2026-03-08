export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

export const LEVEL_STORAGE_KEY = 'offcourselearn:logLevel';
const DEFAULT_LEVEL: LogLevel = 'info';

function getCurrentLevel(): LogLevel {
  if (typeof window === 'undefined') {
    const env = (process.env.LOG_LEVEL ?? '') as LogLevel;
    if (env in LOG_LEVELS) return env;
    return DEFAULT_LEVEL;
  }
  try {
    const stored = localStorage.getItem(LEVEL_STORAGE_KEY) as LogLevel;
    if (stored && stored in LOG_LEVELS) return stored;
  } catch {
    // ignore
  }
  return DEFAULT_LEVEL;
}

function shouldLog(level: LogLevel): boolean {
  return LOG_LEVELS[level] >= LOG_LEVELS[getCurrentLevel()];
}

function format(level: LogLevel, category: string, message: string): string {
  const ts = new Date().toISOString();
  return `[${ts}] [${level.toUpperCase().padEnd(5)}] [${category}] ${message}`;
}

function log(level: LogLevel, category: string, message: string, data?: unknown): void {
  if (!shouldLog(level)) return;
  const line = format(level, category, message);
  if (data !== undefined) {
    if (level === 'error') console.error(line, data);
    else if (level === 'warn') console.warn(line, data);
    else console.log(line, data);
  } else {
    if (level === 'error') console.error(line);
    else if (level === 'warn') console.warn(line);
    else console.log(line);
  }

  // Relay info/warn/error to server so they appear in server stdout / Docker logs.
  // debug stays browser-only to avoid noise from frequent events (e.g. progress saves).
  if (typeof window !== 'undefined' && level !== 'debug') {
    fetch('/api/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ level, category, message }),
    }).catch(() => {}); // fire-and-forget; never block the UI
  }
}

export const logger = {
  debug: (category: string, message: string, data?: unknown) => log('debug', category, message, data),
  info:  (category: string, message: string, data?: unknown) => log('info',  category, message, data),
  warn:  (category: string, message: string, data?: unknown) => log('warn',  category, message, data),
  error: (category: string, message: string, data?: unknown) => log('error', category, message, data),
};

export function setClientLogLevel(level: LogLevel): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LEVEL_STORAGE_KEY, level);
    logger.info('SETTINGS', `Log level changed to: ${level}`);
  } catch {
    // ignore
  }
}

export function getLogLevel(): LogLevel {
  return getCurrentLevel();
}
