# Logging

OffCourseLearn uses a structured console logger (`src/lib/logger.ts`) that supports four log levels and works on both the server (Next.js API routes) and the client (browser).

## Log levels

| Level | Value | When to use |
|-------|-------|-------------|
| `debug` | 0 | Verbose internal events (e.g. progress auto-saves every 5 s) |
| `info` | 1 | Standard operational events (default) |
| `warn` | 2 | Recoverable issues (e.g. PocketBase not reachable on startup) |
| `error` | 3 | Failures that prevent an operation from completing |

Each level includes all levels above it. Setting `warn` means you see `warn` and `error` only.

## Log format

```
[2026-03-08T10:30:00.000Z] [INFO ] [CATEGORY] Message
```

Fields:
- **Timestamp** — ISO 8601 UTC
- **Level** — padded to 5 chars
- **Category** — context group (see below)
- **Message** — human-readable description

## Configuration

### Server-side (API routes)

Set the `LOG_LEVEL` environment variable:

```env
LOG_LEVEL=debug   # debug | info | warn | error
```

Default is `info` when the variable is absent or invalid.

### Client-side (browser)

Change the log level in **Settings → Developer → Log level**. The preference is stored in `localStorage` under the key `offcourselearn:logLevel` and persists across sessions.

## Categories and events

### `APP` — Application startup

| Event | Level | Trigger |
|-------|-------|---------|
| `PocketBase client initialized at <url>` | info | First client-side PocketBase instance created |
| `PocketBase connection successful` | info | Health check passed on startup |
| `PocketBase connection failed — make sure PocketBase is running at <url>` | warn | Health check failed on startup |

### `COURSE` — Course management

| Event | Level | Trigger |
|-------|-------|---------|
| `Course added: "<title>" — N modules, N lessons (from <folder>)` | info | Course created via scan or custom import |
| `Course scan failed: <error>` | error | `/api/courses/scan` threw an error |
| `Course creation failed: <error>` | error | `/api/courses/create` threw an error |
| `Course deleted: <id>` | info | Course deleted from the app |

### `WATCH` — Lesson watching and progress

| Event | Level | Trigger |
|-------|-------|---------|
| `Lesson started: "<title>" in course "<title>"` | info | Lesson page mounts with lesson and course loaded |
| `Progress saved: <N>s (lesson: <id>)` | debug | Progress auto-saved (every 5 s during playback) |
| `Lesson completed: <id>` | info | Lesson marked complete (auto or manual via hook) |
| `Lesson marked as incomplete: <id>` | info | Lesson unchecked as complete |
| `Lesson completed (manual): "<title>"` | info | User clicks "Mark Complete" button |
| `Lesson marked as incomplete (manual): "<title>"` | info | User un-checks the complete button |
| `Course completed: <id> (N/N lessons)` | info | All lessons in a course are completed |
| `Course status updated: <status> (N/N lessons, course: <id>)` | debug | Course status recalculated but not yet completed |
| `Auto-playing next lesson: "<slug>"` | info | Video ended and auto-play advanced to next lesson |
| `Note created for lesson: <id>` | info | First note saved for a lesson |
| `Note updated for lesson: <id>` | info | Existing note content saved |
| `Bookmark added: "<label>" at <N>s (lesson: <id>)` | info | Bookmark created at a timestamp |
| `Bookmark deleted: <id> (lesson: <id>)` | info | Bookmark removed |

### `SETTINGS` — Settings changes

| Event | Level | Trigger |
|-------|-------|---------|
| `Theme changed to: <theme>` | info | User selects light / dark / system |
| `Watch setting changed: autoMarkWatched=<bool>` | info | Auto-mark watched toggle changed |
| `Watch setting changed: autoPlayNext=<bool>` | info | Auto-play next toggle changed |
| `Tag created: "<name>" (<color>)` | info | New tag added in Settings → Tags |
| `Tag updated: "<name>"` | info | Tag name or colour edited |
| `Tag deleted: <id>` | info | Tag removed |
| `Source created: "<name>"` | info | New source added in Settings → Sources |
| `Source updated: "<name>"` | info | Source name edited |
| `Source deleted: <id>` | info | Source removed |
| `Currency created: <code>` | info | New currency added in Settings → Currencies |
| `Currency updated: <code>` | info | Currency fields edited |
| `Currency deleted: <id>` | info | Currency removed |
| `Log level changed to: <level>` | info | Log level selector changed in Settings → Developer |

## Additional events to consider

These are not currently logged but could be added in the future:

- **User login / logout** — useful for multi-user setups
- **Video playback errors** — buffering stalls, codec errors from the video element
- **Course status manually changed** — when a user directly edits course status (not from progress)
- **Wishlist / other-courses CRUD** — same pattern as settings CRUD

## Usage in code

```typescript
import { logger } from '@/lib/logger';

// Basic usage
logger.info('CATEGORY', 'Something happened');
logger.debug('CATEGORY', 'Verbose detail', { someData: 42 });
logger.warn('CATEGORY', 'Non-fatal issue');
logger.error('CATEGORY', 'Operation failed', error);

// Change client log level programmatically
import { setClientLogLevel } from '@/lib/logger';
setClientLogLevel('debug');

// Read current level
import { getLogLevel } from '@/lib/logger';
console.log(getLogLevel()); // 'info'
```
