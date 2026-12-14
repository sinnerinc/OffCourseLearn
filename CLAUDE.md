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
npm run pocketbase  # Starts PocketBase on http://127.0.0.1:8090 (loads .env, e.g. for OIDC_*)
npm run dev         # Starts Next.js on http://localhost:3000 and prints the test credentials

# Create (or reset) the local test accounts, one admin and one user
npm run seed        # Needs PocketBase running and PB_ADMIN_EMAIL/PB_ADMIN_PASSWORD (superuser) in .env
```

Test accounts are defined in `scripts/dev-credentials.mjs` (local dev only; `seed` refuses non-local PocketBase URLs).

## Docker Deployment

OffCourseLearn ships as a single unified image containing both the Next.js app and PocketBase (started/supervised by `docker-entrypoint.sh`); PocketBase is reached through the app at `/pb`, not exposed on a separate port by default.

```bash
# Build the Docker image (app + PocketBase, migrations baked in)
npm run docker:build
# alias, same thing:
npm run docker:build:all

# Start services with Docker Compose
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

**Docker Build Notes:**
- Uses standalone output mode with `--webpack` flag for Google Fonts compatibility
- Public assets are copied to standalone output for proper deployment
- `pocketbase/pb_hooks/` (custom PocketBase routes: first-run setup, admin-only lesson annotation counts; OIDC provider config from `OIDC_*` env vars in `oidc.pb.js`) is copied into the image and loaded with `--hooksDir`
- `pocketbase/pb_migrations/` is copied into the image at build time — new migrations only take effect in Docker after a rebuild (`npm run docker:build`) and restart; they auto-apply on that next container startup

See [Docker Deployment Guide](docs/DOCKER_DEPLOYMENT.md) for detailed instructions.

## Versioning

```bash
# Bump version (patch/minor/major)
npm run version:patch   # 0.1.0 -> 0.1.1
npm run version:minor   # 0.1.0 -> 0.2.0
npm run version:major   # 0.1.0 -> 1.0.0

# Push changes and tags
git push && git push --tags

# Rebuild with new version
npm run docker:build
```

See [scripts/README.md](scripts/README.md) for detailed usage.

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
- Quick rename of modules and lessons (letter case, separators, numbering), when adding a course or later
- Tag-based organization
- Dark mode support
- Optional OIDC single sign-on, configured via `OIDC_*` env vars (see docs/DOCKER_DEPLOYMENT.md)

## API Routes

- `POST /api/courses/scan` - Scan folder and create course
- `POST /api/courses/[courseId]/rename` - Change module and lesson titles in bulk (admins only)
- `GET /api/video/[lessonId]` - Stream video file
