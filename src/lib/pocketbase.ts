import PocketBase from 'pocketbase';

// Cache for runtime config
let cachedPocketBaseUrl: string | null = null;
let configPromise: Promise<string> | null = null;

// Get PocketBase URL with runtime support for Docker deployments
async function getPocketBaseUrl(): Promise<string> {
  // Server-side: use internal Docker network URL or env var
  if (typeof window === 'undefined') {
    return process.env.POCKETBASE_URL || process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';
  }

  // Client-side: return cached URL if available
  if (cachedPocketBaseUrl) {
    return cachedPocketBaseUrl;
  }

  // If already fetching, return existing promise
  if (configPromise) {
    return configPromise;
  }

  // Fetch runtime config from API endpoint
  configPromise = fetch('/api/config')
    .then(res => res.json())
    .then(data => {
      cachedPocketBaseUrl = data.pocketbaseUrl;
      return cachedPocketBaseUrl!;
    })
    .catch(() => {
      // Fallback if config endpoint fails
      cachedPocketBaseUrl = 'http://127.0.0.1:8090';
      return cachedPocketBaseUrl;
    })
    .finally(() => {
      configPromise = null;
    });

  return configPromise;
}

// Client-side singleton
let clientInstance: PocketBase | null = null;
let clientInitPromise: Promise<PocketBase> | null = null;

export function getPocketBase(): PocketBase | Promise<PocketBase> {
  if (typeof window === 'undefined') {
    // Server-side: create new instance each time
    const url = process.env.POCKETBASE_URL || process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';
    return new PocketBase(url);
  }

  // Client-side: return existing instance if available
  if (clientInstance) {
    return clientInstance;
  }

  // If already initializing, return existing promise
  if (clientInitPromise) {
    return clientInitPromise;
  }

  // Initialize client with runtime URL
  clientInitPromise = getPocketBaseUrl().then(url => {
    clientInstance = new PocketBase(url);

    // Load auth from localStorage if available
    clientInstance.authStore.loadFromCookie(document.cookie);

    // Update cookie on auth change
    clientInstance.authStore.onChange(() => {
      document.cookie = clientInstance!.authStore.exportToCookie({ httpOnly: false });
    });

    return clientInstance;
  }).finally(() => {
    clientInitPromise = null;
  });

  return clientInitPromise;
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
