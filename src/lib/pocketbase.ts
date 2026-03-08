import PocketBase from 'pocketbase';
import { logger } from '@/lib/logger';

// Cache for runtime config URL
let cachedPocketBaseUrl: string | null = null;

// Fetch runtime config synchronously on first load (blocks initial render briefly)
function getPocketBaseUrl(): string {
  // Server-side: use internal Docker network URL or env var
  if (typeof window === 'undefined') {
    return process.env.POCKETBASE_URL || process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';
  }

  // Client-side: return cached URL if available
  if (cachedPocketBaseUrl) {
    return cachedPocketBaseUrl;
  }

  // Try to get URL from window global (set by initial config fetch)
  if (typeof (window as any).__POCKETBASE_URL__ === 'string') {
    cachedPocketBaseUrl = (window as any).__POCKETBASE_URL__;
    return cachedPocketBaseUrl!;
  }

  // Fallback: fetch config synchronously using XMLHttpRequest
  // This blocks but only happens once on first load
  try {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', '/api/config', false); // synchronous
    xhr.send(null);
    if (xhr.status === 200) {
      const data = JSON.parse(xhr.responseText);
      cachedPocketBaseUrl = data.pocketbaseUrl;
      (window as any).__POCKETBASE_URL__ = cachedPocketBaseUrl;
      return cachedPocketBaseUrl!;
    }
  } catch {
    // Ignore errors, use fallback
  }

  // Final fallback
  cachedPocketBaseUrl = 'http://127.0.0.1:8090';
  return cachedPocketBaseUrl;
}

// Client-side singleton
let clientInstance: PocketBase | null = null;

export function getPocketBase(): PocketBase {
  if (typeof window === 'undefined') {
    // Server-side: create new instance each time
    const url = process.env.POCKETBASE_URL || process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';
    return new PocketBase(url);
  }

  // Client-side: return existing instance if available
  if (clientInstance) {
    return clientInstance;
  }

  // Initialize client with runtime URL
  const url = getPocketBaseUrl();
  clientInstance = new PocketBase(url);
  logger.info('APP', `PocketBase client initialized at ${url}`);

  // Check connection asynchronously and log result
  clientInstance.health.check().then(() => {
    logger.info('APP', 'PocketBase connection successful');
  }).catch(() => {
    logger.warn('APP', `PocketBase connection failed — make sure PocketBase is running at ${url}`);
  });

  // Load auth from localStorage if available
  clientInstance.authStore.loadFromCookie(document.cookie);

  // Update cookie on auth change (secure: false for LAN HTTP access)
  clientInstance.authStore.onChange(() => {
    document.cookie = clientInstance!.authStore.exportToCookie({ httpOnly: false, secure: false });
  });

  return clientInstance;
}

// Server-side instance for API routes
export function getServerPocketBase(): PocketBase {
  const url = process.env.POCKETBASE_URL || process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';
  return new PocketBase(url);
}

// Type-safe collection names
export const Collections = {
  COURSES: 'courses',
  MODULES: 'modules',
  LESSONS: 'lessons',
  PROGRESS: 'progress',
  NOTES: 'notes',
  BOOKMARKS: 'bookmarks',
  TAGS: 'tags',
  WISHLIST_COURSES: 'wishlist_courses',
  SOURCES: 'sources',
  CURRENCIES: 'currencies',
  OTHER_COURSES: 'other_courses',
} as const;

export type CollectionName = typeof Collections[keyof typeof Collections];

// Helper to handle PocketBase errors
export class PocketBaseError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'PocketBaseError';
    this.status = status;
    this.data = data;
  }
}

export function handlePocketBaseError(error: unknown): never {
  if (error instanceof Error) {
    const pbError = error as { status?: number; data?: unknown };
    throw new PocketBaseError(
      error.message,
      pbError.status || 500,
      pbError.data
    );
  }
  throw new PocketBaseError('Unknown error', 500);
}
