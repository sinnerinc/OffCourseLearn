// Local-development test accounts, shared by seed.mjs (creates them) and
// dev.mjs (prints them). Never use these outside local dev.
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

export const DEV_USERS = [
  { role: 'admin', name: 'Dev Admin', email: 'admin@example.com', password: 'dev-admin-123' },
  { role: 'user', name: 'Dev User', email: 'user@example.com', password: 'dev-user-123' },
];

// `.env` with shell variables on top. Parsed rather than loaded into
// process.env, so it can't override .env.local for the Next.js child process.
export const env = {
  ...(existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}),
  ...process.env,
};

export const PB_URL = (env.POCKETBASE_URL || 'http://127.0.0.1:8090').replace(/\/+$/, '');

export function isLocalUrl(url) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
}

export function passwordSignIn(collection, identity, password) {
  return fetch(`${PB_URL}/api/collections/${collection}/auth-with-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identity, password }),
    signal: AbortSignal.timeout(3000),
  });
}
