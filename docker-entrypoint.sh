#!/bin/sh
set -e

PB_PID=""
APP_PID=""

cleanup() {
  echo "Shutting down..."
  [ -n "$APP_PID" ] && kill "$APP_PID" 2>/dev/null || true
  [ -n "$PB_PID" ] && kill "$PB_PID" 2>/dev/null || true
  wait
}

trap cleanup TERM INT

if [ -n "$EXTERNAL_POCKETBASE_URL" ]; then
  echo "Using external PocketBase: $EXTERNAL_POCKETBASE_URL"
  export POCKETBASE_URL="$EXTERNAL_POCKETBASE_URL"
  export NEXT_PUBLIC_POCKETBASE_URL="${NEXT_PUBLIC_POCKETBASE_URL:-$EXTERNAL_POCKETBASE_URL}"
else
  echo "Starting internal PocketBase..."
  /pb/pocketbase serve --http=0.0.0.0:8090 --dir=/pb_data --migrationsDir=/pb_migrations --hooksDir=/pb_hooks &
  PB_PID=$!

  echo "Waiting for PocketBase to be ready..."
  i=0
  while [ $i -lt 30 ]; do
    if wget --no-verbose --tries=1 --spider http://127.0.0.1:8090/api/health 2>/dev/null; then
      echo "PocketBase is ready."
      break
    fi
    sleep 1
    i=$((i + 1))
  done

  if [ $i -eq 30 ]; then
    echo "PocketBase failed to start within 30 seconds." >&2
    exit 1
  fi

  export POCKETBASE_URL="http://127.0.0.1:8090"
  export NEXT_PUBLIC_POCKETBASE_URL="${NEXT_PUBLIC_POCKETBASE_URL:-http://localhost:3000/pb}"
fi

echo "Starting Next.js application..."
node /app/server.js &
APP_PID=$!

wait "$APP_PID"
