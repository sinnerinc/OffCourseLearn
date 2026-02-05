# Docker Deployment Guide

This guide explains how to deploy OffCourseLearn using Docker and Docker Compose.

## Prerequisites

- Docker (version 20.10 or later)
- Docker Compose (version 2.0 or later)
- Node.js (for running version scripts)

## Quick Start

### 1. Configure Course Folders

Edit `docker-compose.yml` to mount your local course directories:

```yaml
volumes:
  # Mount your course folders
  - /path/to/your/courses:/courses:ro
```

Or set the `COURSES_PATH` environment variable:

```bash
export COURSES_PATH=/path/to/your/courses
```

### 2. Build and Run

#### For Development (building images)

Using npm scripts (recommended):

```bash
# Build both Docker images (PocketBase + App)
npm run docker:build:all

# Or build individually
npm run docker:build:pocketbase  # PocketBase with migrations
npm run docker:build             # Next.js app

# Or build with a custom tag
./scripts/build-docker-pocketbase.sh v1.0.0
./scripts/build-docker.sh v1.0.0

# Start the services
docker-compose up -d

# View logs
docker-compose logs -f
```

#### For End Users (pulling pre-built images)

End users can pull and run pre-built images from the registry:

```bash
# Pull the latest images (done automatically by docker-compose)
docker pull sinnerinc/offcourselearn-pocketbase:alpha
docker pull sinnerinc/offcourselearn:alpha

# Start the services
docker-compose up -d

# View logs
docker-compose logs -f
```

The application will be available at:
- **App**: http://localhost:3000
- **PocketBase Admin**: http://localhost:8090/_/

### 3. Stop the Services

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

Then rebuild both Docker images with the new version:
```bash
npm run docker:build:all
```

Or build them separately:
```bash
npm run docker:build:pocketbase
npm run docker:build
```

## Docker Build Configuration

### Next.js App Image (`Dockerfile`)

The Dockerfile uses Next.js standalone output mode for optimized production builds. This is configured in `next.config.js`:

```javascript
const nextConfig = {
  output: 'standalone',
  // ... other config
};
```

**Build Optimizations:**

1. **Multi-stage build**: Separates dependencies, build, and runtime stages for smaller image size
2. **Webpack build mode**: Uses `--webpack` flag to avoid Google Fonts optimization issues
3. **Standalone output**: Creates a minimal production build with only necessary files
4. **Public assets handling**: Copies static files to standalone output for proper deployment

### PocketBase Image (`Dockerfile.pocketbase`)

The custom PocketBase image extends the official muchobien/pocketbase image and includes versioned database migrations:

```dockerfile
FROM ghcr.io/muchobien/pocketbase:latest
COPY pocketbase/pb_migrations /pb_migrations
```

**Key Features:**

1. **Versioned migrations**: Database schema migrations are baked into the image
2. **Auto-migration on startup**: PocketBase automatically applies migrations when the container starts
3. **No volume mount needed**: Migrations are included in the image, not mounted from the host
4. **Easy updates**: New schema versions are deployed by pushing a new image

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

You can customize the deployment by setting environment variables in a `.env` file:

```env
# Port mappings
APP_PORT=3000
POCKETBASE_PORT=8090

# Course folders path
COURSES_PATH=/path/to/your/courses

# PocketBase URL (for internal communication)
NEXT_PUBLIC_POCKETBASE_URL=http://localhost:8090
```

### PocketBase Configuration

PocketBase is configured via environment variables in `docker-compose.yml`:

```yaml
environment:
  PB_HOST: 0.0.0.0
  PB_PORT: 8090
  TZ: UTC
  # Optional: Uncomment for production
  # PB_ADMIN_EMAIL: admin@yourdomain.com
  # PB_ADMIN_PASSWORD: your-secure-password-here
  # ENCRYPTION: your-32-character-encryption-key
```

For production:
1. Uncomment and set `PB_ADMIN_EMAIL` and `PB_ADMIN_PASSWORD` to auto-create an admin user
2. Generate an encryption key: `openssl rand -hex 16`
3. Uncomment the `ENCRYPTION` env var and command line flag

### Volumes

The docker-compose.yml defines the following volumes:

1. **pb_data**: Persists PocketBase database and files (named volume)
2. **courses**: Mount your local course video directories (bind mount, read-only)

**Note:** Migrations are baked into the PocketBase image and don't need to be mounted.

### Network

Services communicate via a bridge network `offcourselearn-network`:
- The Next.js app connects to PocketBase using the service name `pocketbase`
- Both services are accessible from the host via mapped ports

## Production Deployment

### Security Recommendations

1. **Change default ports** if deploying on a server
2. **Use environment variables** for sensitive configuration
3. **Enable HTTPS** using a reverse proxy (nginx/traefik)
4. **Backup PocketBase data** regularly:
   ```bash
   docker-compose exec pocketbase ./pocketbase/pocketbase backup /pb/pb_data
   ```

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

    location /api/ {
        proxy_pass http://localhost:8090/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
    }
}
```

## Docker Registry

### Pushing to Docker Hub

To push images to Docker Hub:

```bash
# Login to Docker Hub
docker login

# Set registry (your Docker Hub username)
export DOCKER_REGISTRY=sinnerinc

# Build both images with registry tags
npm run docker:build:all

# Push both images to Docker Hub
docker push sinnerinc/offcourselearn-pocketbase:latest
docker push sinnerinc/offcourselearn-pocketbase:0.1.0
docker push sinnerinc/offcourselearn:latest
docker push sinnerinc/offcourselearn:0.1.0
```

End users can then pull the images:

```bash
docker pull sinnerinc/offcourselearn-pocketbase:alpha
docker pull sinnerinc/offcourselearn:alpha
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

Check the PocketBase logs:
```bash
docker-compose logs pocketbase
```

Common issues:
- Data directory permissions issues
- Port 8090 already in use
- Corrupted database (restore from backup)

### Cannot access video files

Ensure course folders are properly mounted in docker-compose.yml:
```yaml
volumes:
  - /absolute/path/to/courses:/courses:ro
```

### App cannot connect to PocketBase

Check that the internal URL is correct:
```yaml
environment:
  - NEXT_PUBLIC_POCKETBASE_URL=http://pocketbase:8090
```

### View service logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f app
docker-compose logs -f pocketbase
```

### Restart services

```bash
docker-compose restart app
docker-compose restart pocketbase
```

## Development with Docker

For development, you can use volume mounting for hot reload:

```yaml
services:
  app:
    build:
      context: .
      dockerfile: Dockerfile.dev
    volumes:
      - .:/app
      - /app/node_modules
      - /app/.next
    environment:
      - NODE_ENV=development
```

## Backup and Restore

### Backup PocketBase Data

```bash
# Create backup
docker-compose exec pocketbase pocketbase backup

# Copy backup to host
docker cp offcourselearn-pocketbase:/pb_data/backups ./backups
```

### Restore PocketBase Data

```bash
# Stop services
docker-compose down

# Restore from backup (copy backup to pb_data volume)
docker cp ./backups/pb_backup.zip offcourselearn-pocketbase:/pb_data/

# Start services and restore
docker-compose up -d
```

## Monitoring

### Health Checks

The PocketBase service includes a health check. View status:

```bash
docker-compose ps
```

### Resource Usage

Monitor container resource usage:

```bash
docker stats offcourselearn-app offcourselearn-pocketbase
```

## Updating

### Update Application and Database

For developers (building from source):

```bash
# Pull latest code
git pull

# Version the app and database schema (optional)
npm run version:patch

# Rebuild both images with new version
npm run docker:build:all

# Push to Docker Hub
docker push sinnerinc/offcourselearn-pocketbase:latest
docker push sinnerinc/offcourselearn:latest

# Restart services
docker-compose up -d
```

For end users (pulling pre-built images):

```bash
# Pull latest images
docker-compose pull

# Restart services with new images
docker-compose up -d

# Or in one command
docker-compose pull && docker-compose up -d
```

**Note:** Database migrations are included in the PocketBase image and will auto-apply on startup when updating to a new version.
