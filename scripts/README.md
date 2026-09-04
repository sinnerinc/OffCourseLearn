# Build and Version Scripts

This directory contains scripts for building Docker images and managing application versions.

## Scripts Overview

### `build-docker.sh`
Builds the single unified Docker image (Next.js app + PocketBase, with migrations from `pocketbase/pb_migrations/` baked in) with proper version tagging. `npm run docker:build:all` is just an alias for the same script.

**Usage:**
```bash
# Build with version from package.json
npm run docker:build
# or
npm run docker:build:all
# or
./scripts/build-docker.sh

# Build with custom tag
./scripts/build-docker.sh v1.0.0
./scripts/build-docker.sh latest
./scripts/build-docker.sh dev
```

**Features:**
- Automatically tags with version from `package.json`
- Tags both versioned and `latest` images
- Supports a Docker registry via `REGISTRY` in `.env` (or the `DOCKER_REGISTRY` env var)
- Prompts to tag and push to the registry when set

**With Docker Registry:**
```bash
export DOCKER_REGISTRY=sinnerinc
npm run docker:build
docker push sinnerinc/offcourselearn:0.1.0
docker push sinnerinc/offcourselearn:latest
```

### `version.sh`
Manages semantic versioning with git integration.

**Usage:**
```bash
# Bump patch version (0.1.0 -> 0.1.1)
npm run version:patch
# or
./scripts/version.sh patch

# Bump minor version (0.1.0 -> 0.2.0)
npm run version:minor
# or
./scripts/version.sh minor

# Bump major version (0.1.0 -> 1.0.0)
npm run version:major
# or
./scripts/version.sh major
```

**What it does:**
1. Updates version in `package.json`
2. Stages changes to git
3. Creates a commit with message: `chore: bump version to X.X.X`
4. Creates a git tag: `vX.X.X`

**Interactive prompts:**
- Warns if working directory has uncommitted changes
- Asks for confirmation before creating commit and tag
- Can bump version without git commit if desired

**After versioning:**
```bash
# Push changes and tags to remote
git push && git push --tags

# Rebuild the Docker image with the new version
npm run docker:build
```

## Typical Workflow

### 1. Development Cycle
```bash
# Make your changes
git add .
git commit -m "feat: add new feature"

# When ready to release
npm run version:patch  # or minor/major
git push && git push --tags

# Build and deploy
npm run docker:build
docker-compose up -d
```

### 2. Production Release to Docker Hub
```bash
# Ensure working directory is clean
git status

# Bump version
npm run version:minor

# Push to repository
git push && git push --tags

# Build with registry
export DOCKER_REGISTRY=sinnerinc
npm run docker:build

# Push to Docker Hub
docker push sinnerinc/offcourselearn:0.2.0
docker push sinnerinc/offcourselearn:latest

# End users can now deploy
# docker-compose pull && docker-compose up -d
```

### 3. Quick Development Build
```bash
# Build without versioning
./scripts/build-docker.sh dev

# Run locally
docker-compose up -d
```

## NPM Scripts Reference

All scripts are available as npm commands:

```json
{
  "docker:build": "Build the unified OffCourseLearn Docker image (app + PocketBase) with current version",
  "docker:build:all": "Alias for docker:build",
  "version:major": "Bump major version (breaking changes)",
  "version:minor": "Bump minor version (new features)",
  "version:patch": "Bump patch version (bug fixes)"
}
```

## Semantic Versioning Guide

Follow [Semantic Versioning 2.0.0](https://semver.org/):

- **MAJOR** (1.0.0 -> 2.0.0): Breaking changes, incompatible API changes
- **MINOR** (1.0.0 -> 1.1.0): New features, backward-compatible
- **PATCH** (1.0.0 -> 1.0.1): Bug fixes, backward-compatible

## Environment Variables

### `DOCKER_REGISTRY`
Optional. Prepends registry URL to image names.

```bash
# Without registry (local images)
FULL_IMAGE="offcourselearn:0.1.0"

# With registry
export DOCKER_REGISTRY=docker.io/username
FULL_IMAGE="docker.io/username/offcourselearn:0.1.0"
```

## Troubleshooting

### "Permission denied" when running scripts
```bash
chmod +x scripts/*.sh
```

### Docker build fails

Common issues and solutions:

**1. Missing package-lock.json error:**
```bash
# Check .dockerignore doesn't exclude package-lock.json
grep package-lock.json .dockerignore
# If found, comment it out or remove it
```

**2. Google Fonts optimization error:**
The build script uses `--webpack` flag to avoid this. If building manually:
```bash
docker build -t offcourselearn:test .
# The Dockerfile already includes: RUN npm run build -- --webpack
```

**3. Missing public assets in production:**
The Dockerfile copies public files to standalone output. Verify this line exists:
```dockerfile
RUN mkdir -p .next/standalone/public && cp -r public/* .next/standalone/public/ || true
```

**4. General troubleshooting:**
```bash
# Check Docker is running
docker ps

# Check Dockerfile exists
ls -la Dockerfile

# Try building manually with verbose output
docker build --progress=plain -t offcourselearn:test .

# Check build context size
docker build --no-cache -t offcourselearn:test . 2>&1 | head -20
```

### Version script warns about dirty working directory
```bash
# Check what's changed
git status

# Commit or stash changes first
git add .
git commit -m "your message"

# Or force continue when prompted
```

### Can't push to git
```bash
# Ensure you have a remote configured
git remote -v

# Set upstream if needed
git push -u origin main
```
