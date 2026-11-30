# Docker Deployment Guide

This guide explains how to deploy OffCourseLearn using Docker and Docker Compose.

OffCourseLearn ships as a **single unified image** containing both the Next.js app and PocketBase. `docker-entrypoint.sh` starts PocketBase internally (unless `EXTERNAL_POCKETBASE_URL` is set) and then starts the Next.js server; the browser talks to PocketBase through the app itself at `/pb`, so no separate PocketBase port needs to be exposed.

## Prerequisites

- Docker (version 20.10 or later)
- Docker Compose (version 2.0 or later)
- Node.js (for running version scripts)

## Quick Start

### 1. Configure Course Folders

Edit `docker-compose.yml` to mount your local course directories:

```yaml
volumes:
  - ${COURSES_PATH:-./courses}:/courses:ro
```

Or set the `COURSES_PATH` environment variable (e.g. in `.env`):

```bash
export COURSES_PATH=/path/to/your/courses
```

### 2. Build and Run

#### For Development (building the image yourself)

Using the npm script (recommended):

```bash
# Build the image (app + PocketBase, migrations baked in)
npm run docker:build
# alias, same thing:
npm run docker:build:all

# Or with a custom tag
./scripts/build-docker.sh v1.0.0

# Start the service
docker-compose up -d

# View logs
docker-compose logs -f
```

#### For End Users (pulling the pre-built image)

`docker-compose.yml` already points at the published image, so you can just run:

```bash
docker-compose up -d
```

This pulls `sinnerinc/offcourselearn:latest` automatically and starts the service.

The application will be available at:
- **App**: http://localhost:3000
- **PocketBase Admin**: http://localhost:3000/pb/_/ (or http://localhost:8090/_/ if you uncomment the `8090:8090` port mapping in `docker-compose.yml`)

### 3. Stop the Service

```bash
docker-compose down
```

To remove volumes as well:

```bash
docker-compose down -v
```

## Versioning

OffCourseLearn includes scripts for semantic versioning:

```bash
# Bump patch version (0.1.0 -> 0.1.1)
npm run version:patch

# Bump minor version (0.1.0 -> 0.2.0)
npm run version:minor

# Bump major version (0.1.0 -> 1.0.0)
npm run version:major
```

The version script will:
1. Update version in `package.json`
2. Create a git commit
3. Create a git tag (e.g., `v0.1.1`)

After versioning, push changes and tags:
```bash
git push && git push --tags
```

Then rebuild the image with the new version:
```bash
npm run docker:build
```

## Docker Build Configuration

### The image (`Dockerfile`)

A single multi-stage `Dockerfile` builds the whole thing:

1. Fetches the official `ghcr.io/muchobien/pocketbase` binary
2. Builds the Next.js app in standalone output mode (configured via `output: 'standalone'` in `next.config.js`)
3. Assembles a slim Alpine runtime image containing the built Next.js app, the PocketBase binary, and `pocketbase/pb_migrations/`
4. `docker-entrypoint.sh` supervises both processes at container startup

**Build Optimizations:**

1. **Multi-stage build**: Separates dependencies, build, and runtime stages for smaller image size
2. **Webpack build mode**: Uses `--webpack` flag (`npm run build -- --webpack`) to avoid Google Fonts optimization issues
3. **Standalone output**: Creates a minimal production build with only necessary files
4. **Public assets handling**: Copies static files to standalone output for proper deployment

### Migrations

Database schema migrations (`pocketbase/pb_migrations/`) are copied into the image at build time:

```dockerfile
COPY pocketbase/pb_migrations /pb_migrations
```

- **Versioned migrations**: Schema changes are baked into the image, not mounted from the host
- **Auto-migration on startup**: PocketBase automatically applies any new migrations found in `/pb_migrations` when the container starts
- **Hooks**: `pocketbase/pb_hooks/` is copied to `/pb_hooks` and loaded via `--hooksDir`. They provide first-run setup and admin-only endpoints; an `EXTERNAL_POCKETBASE_URL` instance must load the same hooks
- **To pick up a new migration**: rebuild the image (`npm run docker:build`) and restart (`docker-compose up -d`) — editing `pocketbase/pb_migrations/` on the host has no effect on an already-built image

### `.dockerignore` Configuration

The `.dockerignore` file excludes unnecessary files from the Docker build context. **Important:** `package-lock.json` must NOT be ignored to ensure reproducible builds.

```
# ❌ Don't ignore package-lock.json
# package-lock.json

# ✅ Do ignore these
node_modules
.next
.git
*.md
```

## Configuration

### Environment Variables

Set these in a `.env` file next to `docker-compose.yml` (see `docker-compose.yml` for the full list with inline docs):

```env
# Where your course folders live on the host
COURSES_PATH=/path/to/your/courses

# Public PocketBase URL used by the browser. Defaults to the built-in
# same-origin proxy, so you usually don't need to set this.
PUBLIC_POCKETBASE_URL=http://localhost:3000/pb

# Optional: point at a PocketBase instance you run yourself instead of the
# built-in one. When set, the container's internal PocketBase does NOT start.
# EXTERNAL_POCKETBASE_URL=http://some-host:8090

# Optional: registry prefix used by scripts/build-docker.sh
REGISTRY=sinnerinc
```

### Single Sign-On (OIDC)

OffCourseLearn can sign users in through any OpenID Connect provider (Pocket ID,
Authentik, Keycloak, Authelia, …). It is configured purely with environment
variables in `.env`; no extra libraries or admin-UI setup are needed.

1. At your provider, create an OIDC client (confidential, authorization code flow)
   with the redirect URI **`<app URL>/auth/callback`**, e.g.
   `https://learn.example.com/auth/callback`.
2. Add to `.env`:

   ```bash
   OIDC_ISSUER_URL=https://id.example.com      # Pocket ID: base URL; Authentik: .../application/o/<slug>/
   OIDC_CLIENT_ID=...
   OIDC_CLIENT_SECRET=...
   OIDC_DISPLAY_NAME=Pocket ID                 # button label: "Sign in with Pocket ID"
   # OIDC_DISABLE_PASSWORD=true                # only allow OIDC sign-in
   # OIDC_ALLOW_SIGNUP=true                    # auto-create accounts for unknown users
   ```

3. Restart the container (`docker-compose up -d`). The log shows
   `[OIDC] Provider "…" configured from …` on success. No rebuild is needed.

How it behaves:

- **Who can sign in.** By default only users that already exist in OffCourseLearn,
  matched by **email**, can sign in with OIDC; the account is linked on first
  sign-in. Create the user under Administration → Users first (or use the same
  email as the first admin you created on `/setup`). With `OIDC_ALLOW_SIGNUP=true`,
  unknown users get a new account with the **user** role.
- **Password sign-in.** Stays available unless `OIDC_DISABLE_PASSWORD=true`. It is
  always re-enabled when OIDC is not (or no longer) configured, so you can't lock
  yourself out by removing the OIDC variables. If you do get locked out, the
  PocketBase superuser at `/_/` is unaffected.
- **Startup.** On every start PocketBase reads `<issuer>/.well-known/openid-configuration`.
  If the provider is unreachable at that moment, the endpoints from the last
  successful start are reused.
- **Networking.** The issuer URL is used by PocketBase *inside the container* and,
  for the login page, by the browser — so it must resolve to the provider from
  both. `http://127.0.0.1:…` will not work inside Docker; use a hostname both can reach.
- The client secret is only read by PocketBase and is never sent to the browser.
- The provider is stored as the `oidc` OAuth2 provider of the `users` collection.
  It is overwritten from the environment on every start, so edit `.env`, not the
  admin UI. Other OAuth2 providers you add in the admin UI are left alone.

### Volumes

`docker-compose.yml` defines:

1. **`pb_data`** (named volume): persists the PocketBase database and files
2. **courses** (bind mount, read-only): your local course video directories, mounted at `/courses`

**Note:** Migrations are baked into the image and don't need to be mounted.

### Network

The container runs on its own bridge network (`offcourselearn-network`); since app and PocketBase live in the same container, there's no cross-service network hop — the app talks to PocketBase over `127.0.0.1:8090` internally and proxies it to the browser at `/pb`.

## Production Deployment

### Security Recommendations

1. **Change default ports** if deploying on a server
2. **Use environment variables** for sensitive configuration
3. **Enable HTTPS** using a reverse proxy (nginx/traefik)
4. **Backup PocketBase data** regularly (see [Backup and Restore](#backup-and-restore) below)

### Reverse Proxy Example (Nginx)

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

PocketBase is reached through the app's own `/pb` route, so a single upstream (port 3000) is all a reverse proxy needs — no separate `/api/` block for PocketBase.

## Docker Registry

### Pushing to Docker Hub

```bash
# Login to Docker Hub
docker login

# Set registry (your Docker Hub username)
export DOCKER_REGISTRY=sinnerinc

# Build with registry tags
npm run docker:build

# Push to Docker Hub
docker push sinnerinc/offcourselearn:latest
docker push sinnerinc/offcourselearn:0.1.0
```

End users can then pull the image:

```bash
docker pull sinnerinc/offcourselearn:latest
docker-compose up -d
```

## Troubleshooting

### Docker Build Issues

**Google Fonts optimization error:**
The Dockerfile uses `--webpack` flag to avoid Next.js optimization issues with Google Fonts:
```dockerfile
RUN npm run build -- --webpack
```

**Missing public assets in production:**
Public files are explicitly copied to the standalone output:
```dockerfile
RUN mkdir -p .next/standalone/public && cp -r public/* .next/standalone/public/ || true
```

This ensures static assets (images, fonts, etc.) are available in the production build.

### PocketBase not starting

Check the container logs — both processes log to the same stream:
```bash
docker-compose logs -f
```

Common issues:
- `pb_data` volume permissions issues
- Port 3000 already in use on the host
- Corrupted database (restore from backup)

### Cannot access video files

Ensure course folders are properly mounted in `docker-compose.yml`:
```yaml
volumes:
  - /absolute/path/to/courses:/courses:ro
```

### App cannot connect to PocketBase

By default the app talks to its own internal PocketBase via the `/pb` proxy — you shouldn't need to configure this. If you're pointing at an `EXTERNAL_POCKETBASE_URL`, verify that URL is reachable from inside the container.

### View service logs

```bash
docker-compose logs -f
```

### Restart the service

```bash
docker-compose restart app
```

## Backup and Restore

The bundled PocketBase binary has no `backup` CLI subcommand — backups are created and restored through the Admin UI (http://localhost:3000/pb/_/ → Settings → Backups) or its REST API (`/api/backups`).

Alternatively, back up the `pb_data` named volume directly (find its exact name with `docker volume ls`, e.g. `offcourselearn_pb_data`):

### Backup PocketBase Data

The simplest option is a filesystem copy of the `pb_data` volume while the container is stopped:

```bash
docker-compose down
docker run --rm -v offcourselearn_pb_data:/pb_data -v "$PWD/backups":/backup alpine \
  tar czf /backup/pb_data-$(date +%Y%m%d).tar.gz -C / pb_data
docker-compose up -d
```

### Restore PocketBase Data

```bash
docker-compose down
docker run --rm -v offcourselearn_pb_data:/pb_data -v "$PWD/backups":/backup alpine \
  sh -c "rm -rf /pb_data/* && tar xzf /backup/pb_data-YYYYMMDD.tar.gz -C /"
docker-compose up -d
```

## Monitoring

### Health Checks

The service includes a health check against the app's `/api/health` endpoint. View status:

```bash
docker-compose ps
```

### Resource Usage

```bash
docker stats offcourselearn-app
```

## Updating

### Update Application and Database

For developers (building from source):

```bash
# Pull latest code
git pull

# Version the app and database schema (optional)
npm run version:patch

# Rebuild the image with the new version
npm run docker:build

# Push to Docker Hub
docker push sinnerinc/offcourselearn:latest

# Restart the service
docker-compose up -d
```

For end users (pulling the pre-built image):

```bash
# Pull the latest image and restart
docker-compose pull && docker-compose up -d
```

**Note:** Database migrations are baked into the image and auto-apply on startup when updating to a new version.
