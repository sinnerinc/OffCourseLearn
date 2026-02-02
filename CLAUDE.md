# OffCourseLearn

Personal offline course learning tracker with video playback, progress tracking, and note-taking capabilities.

## Tech Stack

- **Frontend**: Next.js 16 (App Router) + TypeScript
- **Backend**: PocketBase (SQLite-based)
- **UI**: Tailwind CSS + shadcn/ui
- **State Management**: TanStack Query (React Query)

## Development

```bash
# Install dependencies
npm install

# Start both PocketBase and Next.js
npm run dev:all

# Or run separately:
npm run pocketbase  # Starts PocketBase on http://127.0.0.1:8090
npm run dev         # Starts Next.js on http://localhost:3000
```

## PocketBase Setup

1. Download PocketBase for your platform from https://pocketbase.io/docs/
2. Place the binary in `./pocketbase/pocketbase`
3. Run `npm run pocketbase` to start
4. Access admin UI at http://127.0.0.1:8090/_/

The migrations in `pocketbase/pb_migrations/` will auto-apply on first run.

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── courses/           # Course list and detail pages
│   ├── tags/              # Tag management
│   └── settings/          # App settings
├── components/
│   ├── ui/                # shadcn/ui components
│   └── *.tsx              # Custom components
├── lib/
│   ├── pocketbase.ts      # PocketBase client
│   ├── hooks/             # React Query hooks
│   └── utils.ts           # Utility functions
└── types/
    └── index.ts           # TypeScript types
```

## Key Features

- Scan local folders to import courses
- Video playback with progress tracking
- Markdown notes per lesson
- Bookmarks with timestamps
- Tag-based organization
- Dark mode support

## API Routes

- `POST /api/courses/scan` - Scan folder and create course
- `GET /api/video/[lessonId]` - Stream video file
