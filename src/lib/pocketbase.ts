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

// Sibling cookie that remembers the "remember me" expiry across auth-store
// changes (e.g. token refresh), so the auth cookie isn't silently reset to
// PocketBase's default token duration on every onChange. Kept as a cookie
// (not localStorage) so it lives and dies alongside the auth cookie.
export const REMEMBER_ME_COOKIE = 'pb_remember_until';

function getCookieValue(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function setRememberMeCookie(expires: Date) {
  document.cookie = `${REMEMBER_ME_COOKIE}=${expires.toISOString()}; Path=/; Expires=${expires.toUTCString()}`;
}

export function clearRememberMeCookie() {
  document.cookie = `${REMEMBER_ME_COOKIE}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;`;
}

const REMEMBER_ME_DAYS = 30;

// Writes the `pb_auth` cookie right after a successful sign-in (password or
// OIDC), with a 30-day expiry when "remember me" was chosen and a session
// cookie otherwise.
export function persistSignIn(pb: PocketBase, rememberMe: boolean) {
  const cookieOptions: Record<string, unknown> = { httpOnly: false, secure: false };
  if (rememberMe) {
    const expires = new Date(Date.now() + REMEMBER_ME_DAYS * 24 * 60 * 60 * 1000);
    cookieOptions.expires = expires;
    // Persist the chosen expiry so later auth-store changes (e.g. token
    // refresh) don't reset the cookie back to PocketBase's default duration.
    setRememberMeCookie(expires);
  } else {
    clearRememberMeCookie();
  }
  document.cookie = pb.authStore.exportToCookie(
    cookieOptions as Parameters<typeof pb.authStore.exportToCookie>[0]
  );
}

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

  // Update cookie on auth change (secure: false for LAN HTTP access).
  // Reuse the "remember me" expiry (if any) so token refreshes and other
  // auth-store mutations don't silently shrink the cookie back down to
  // PocketBase's default token duration.
  clientInstance.authStore.onChange(() => {
    const cookieOptions: Record<string, unknown> = { httpOnly: false, secure: false };
    const rememberUntil = getCookieValue(REMEMBER_ME_COOKIE);
    if (rememberUntil) {
      const expires = new Date(rememberUntil);
      if (expires.getTime() > Date.now()) {
        cookieOptions.expires = expires;
      } else {
        clearRememberMeCookie();
      }
    }
    const authStore = clientInstance!.authStore;
    document.cookie = authStore.exportToCookie(
      cookieOptions as Parameters<typeof authStore.exportToCookie>[0]
    );
  });

  // Renew the auth token on app load so long-lived ("remember me") sessions
  // actually slide forward instead of expiring after the token's original
  // server-side duration. Success flows through the onChange handler above
  // and re-exports the cookie with a fresh token/exp.
  if (clientInstance.authStore.isValid) {
    clientInstance.collection('users').authRefresh().catch(() => {
      // Token is no longer valid (expired/revoked) — clear it so the user
      // is cleanly redirected to /login instead of being stuck with a
      // stale session that keeps failing requests.
      clientInstance!.authStore.clear();
      clearRememberMeCookie();
      window.location.href = '/login';
    });
  }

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
  SOURCES: 'sources',
  CURRENCIES: 'currencies',
  OTHER_COURSES: 'other_courses',
  ACTIVITY: 'activity',
  COURSE_STATES: 'course_states',
  USERS: 'users',
} as const;

// ID of the signed-in user (client-side). Per-user records must carry it in
// their `user` field — PocketBase API rules reject creates without it.
export function getCurrentUserId(): string {
  return getPocketBase().authStore.model?.id ?? '';
}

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
