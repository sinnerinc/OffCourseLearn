#!/bin/bash
set -e

# Build Docker image script for OffCourseLearn
# Usage: ./scripts/build-docker.sh [tag]

# Load .env from project root if present
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$SCRIPT_DIR/../.env"
if [ -f "$ENV_FILE" ]; then
  # Export only simple KEY=VALUE lines, skip comments and blanks
  set -o allexport
  # shellcheck disable=SC1090
  source <(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' "$ENV_FILE")
  set +o allexport
fi

# Resolve registry: .env REGISTRY takes priority, then DOCKER_REGISTRY env var
REGISTRY="${REGISTRY:-${DOCKER_REGISTRY:-}}"

# ── Check registry ────────────────────────────────────────────────────────────
if [ -z "$REGISTRY" ]; then
  echo "⚠️  REGISTRY is not set (no value in .env or environment)."
  echo "   Set REGISTRY=your.registry.io/username in .env and re-run."
  echo ""
  read -r -p "Continue anyway (local build only)? [y/N] " CONFIRM
  case "$CONFIRM" in
    [yY][eE][sS]|[yY]) ;;
    *) echo "Aborted."; exit 1 ;;
  esac
fi

# ── Image names ───────────────────────────────────────────────────────────────
VERSION=$(node -p "require('./package.json').version")
IMAGE_NAME="offcourselearn"
TAG="${1:-$VERSION}"

LOCAL_IMAGE="$IMAGE_NAME:$TAG"
LOCAL_LATEST="$IMAGE_NAME:latest"

echo "Building Docker image..."
echo "Local image : $LOCAL_IMAGE"
echo "Version     : $VERSION"
[ -n "$REGISTRY" ] && echo "Registry    : $REGISTRY"
echo ""

# ── Build local image ─────────────────────────────────────────────────────────
docker build -t "$LOCAL_IMAGE" -t "$LOCAL_LATEST" .

echo ""
echo "✓ Local image built successfully!"
echo "  - $LOCAL_IMAGE"
echo "  - $LOCAL_LATEST"

# ── Remote tagging & push (only when REGISTRY is set) ────────────────────────
if [ -n "$REGISTRY" ]; then
  REMOTE_IMAGE="$REGISTRY/$IMAGE_NAME:$TAG"
  REMOTE_LATEST="$REGISTRY/$IMAGE_NAME:latest"

  echo ""
  read -r -p "Tag local images for remote registry ($REGISTRY)? [y/N] " DO_TAG
  case "$DO_TAG" in
    [yY][eE][sS]|[yY])
      docker tag "$LOCAL_IMAGE"  "$REMOTE_IMAGE"
      docker tag "$LOCAL_LATEST" "$REMOTE_LATEST"
      echo "✓ Tagged:"
      echo "  - $REMOTE_IMAGE"
      echo "  - $REMOTE_LATEST"

      echo ""
      read -r -p "Push to registry? [y/N] " DO_PUSH
      case "$DO_PUSH" in
        [yY][eE][sS]|[yY])
          docker push "$REMOTE_IMAGE"
          docker push "$REMOTE_LATEST"
          echo "✓ Pushed:"
          echo "  - $REMOTE_IMAGE"
          echo "  - $REMOTE_LATEST"
          ;;
        *)
          echo "Skipped push."
          ;;
      esac
      ;;
    *)
      echo "Skipped remote tagging."
      ;;
  esac
fi

echo ""
echo "To run: docker-compose up -d"
