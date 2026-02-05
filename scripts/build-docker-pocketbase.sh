#!/bin/bash
set -e

# Build Docker image script for OffCourseLearn PocketBase
# Usage: ./scripts/build-docker-pocketbase.sh [tag]

# Get version from package.json
VERSION=$(node -p "require('./package.json').version")
IMAGE_NAME="offcourselearn-pocketbase"
REGISTRY="${DOCKER_REGISTRY:-}"  # Optional: set DOCKER_REGISTRY env var for remote registry

# Use custom tag if provided, otherwise use version from package.json
TAG="${1:-$VERSION}"

# Build full image name
if [ -n "$REGISTRY" ]; then
  FULL_IMAGE="$REGISTRY/$IMAGE_NAME:$TAG"
  LATEST_IMAGE="$REGISTRY/$IMAGE_NAME:latest"
else
  FULL_IMAGE="$IMAGE_NAME:$TAG"
  LATEST_IMAGE="$IMAGE_NAME:latest"
fi

echo "Building PocketBase Docker image..."
echo "Image: $FULL_IMAGE"
echo "Version: $VERSION"
echo ""

# Build the image
docker build -f Dockerfile.pocketbase -t "$FULL_IMAGE" -t "$LATEST_IMAGE" .

echo ""
echo "✓ PocketBase Docker image built successfully!"
echo ""
echo "Tagged as:"
echo "  - $FULL_IMAGE"
echo "  - $LATEST_IMAGE"
echo ""
echo "To push to registry (if configured):"
echo "  docker push $FULL_IMAGE"
echo "  docker push $LATEST_IMAGE"
