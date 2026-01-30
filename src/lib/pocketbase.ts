import PocketBase from 'pocketbase';

const POCKETBASE_URL = process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';

// Client-side singleton
let clientInstance: PocketBase | null = null;

export function getPocketBase(): PocketBase {
  if (typeof window === 'undefined') {
    // Server-side: create new instance each time
    return new PocketBase(POCKETBASE_URL);
  }

  // Client-side: use singleton
  if (!clientInstance) {
    clientInstance = new PocketBase(POCKETBASE_URL);

    // Load auth from localStorage if available
    clientInstance.authStore.loadFromCookie(document.cookie);

    // Update cookie on auth change
    clientInstance.authStore.onChange(() => {
      document.cookie = clientInstance!.authStore.exportToCookie({ httpOnly: false });
    });
  }

  return clientInstance;
}

// Server-side instance for API routes
export function getServerPocketBase(): PocketBase {
  return new PocketBase(POCKETBASE_URL);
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
