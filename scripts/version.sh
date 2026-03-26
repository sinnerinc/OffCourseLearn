#!/bin/bash
set -e

# Version bump script for OffCourseLearn
# Usage: ./scripts/version.sh [major|minor|patch]

BUMP_TYPE="${1:-patch}"

# Validate bump type
if [[ ! "$BUMP_TYPE" =~ ^(major|minor|patch)$ ]]; then
  echo "Error: Invalid version bump type '$BUMP_TYPE'"
  echo "Usage: ./scripts/version.sh [major|minor|patch]"
  exit 1
fi

# Get current version
CURRENT_VERSION=$(node -p "require('./package.json').version")
echo "Current version: $CURRENT_VERSION"

# Check if working directory is clean
if [ -n "$(git status --porcelain)" ]; then
  echo ""
  echo "Warning: Working directory is not clean."
  echo "Uncommitted changes:"
  git status --short
  echo ""
  read -p "Continue anyway? (y/N) " -n 1 -r
  echo
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Aborted."
    exit 1
  fi
fi

# Bump version using npm
echo ""
echo "Bumping $BUMP_TYPE version..."
npm version "$BUMP_TYPE" --no-git-tag-version

# Get new version
NEW_VERSION=build-$(node -p "require('./package.json').version")
echo "New version: $NEW_VERSION"

# Stage package.json changes
git add package.json package-lock.json 2>/dev/null || git add package.json

# Create commit
echo ""
read -p "Create git commit and tag? (Y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Nn]$ ]]; then
  # Commit the version bump
  git commit -m "chore: bump version to $NEW_VERSION"

  # Create git tag
  git tag -a "v$NEW_VERSION" -m "Version $NEW_VERSION"

  echo ""
  echo "✓ Version bumped to $NEW_VERSION"
  echo "✓ Commit created"
  echo "✓ Tag v$NEW_VERSION created"
  echo ""
  echo "To push changes and tags:"
  echo "  git push && git push --tags"
else
  echo ""
  echo "✓ Version bumped to $NEW_VERSION (not committed)"
  echo ""
  echo "To commit manually:"
  echo "  git commit -m 'chore: bump version to $NEW_VERSION'"
  echo "  git tag -a v$NEW_VERSION -m 'Version $NEW_VERSION'"
fi
