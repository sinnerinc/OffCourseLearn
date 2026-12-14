#!/usr/bin/env node
// Creates the local test accounts from dev-credentials.mjs, or resets their
// password and role if they exist. Other accounts are not touched.
// Needs PocketBase running and superuser credentials (PB_ADMIN_EMAIL /
// PB_ADMIN_PASSWORD in .env).
import { DEV_USERS, PB_URL, env, isLocalUrl, passwordSignIn } from './dev-credentials.mjs';

function fail(message) {
  console.error(message);
  process.exit(1);
}

// The passwords are public (committed to the repo).
if (!isLocalUrl(PB_URL)) fail(`Refusing to create test accounts on a non-local PocketBase: ${PB_URL}`);

if (!env.PB_ADMIN_EMAIL || !env.PB_ADMIN_PASSWORD) {
  fail('Set PB_ADMIN_EMAIL and PB_ADMIN_PASSWORD in .env to a PocketBase superuser.');
}

const auth = await passwordSignIn('_superusers', env.PB_ADMIN_EMAIL, env.PB_ADMIN_PASSWORD).catch(() =>
  fail(`PocketBase is not reachable at ${PB_URL}. Start it with: npm run pocketbase`)
);
if (!auth.ok) {
  fail(
    `PocketBase rejected PB_ADMIN_EMAIL / PB_ADMIN_PASSWORD from .env (HTTP ${auth.status}). To set them:\n` +
      '  ./pocketbase/pocketbase superuser upsert <email> <password>'
  );
}
const { token } = await auth.json();

async function api(method, path, body) {
  const res = await fetch(`${PB_URL}/api/collections/users/records${path}`, {
    method,
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) fail(`${method} users${path} failed: ${JSON.stringify(json)}`);
  return json;
}

for (const { role, name, email, password } of DEV_USERS) {
  const { items } = await api('GET', `?filter=${encodeURIComponent(`email = "${email}"`)}`);
  const data = { role, verified: true, password, passwordConfirm: password };
  if (items[0]) await api('PATCH', `/${items[0].id}`, data);
  else await api('POST', '', { ...data, name, email });
  console.log(`${items[0] ? 'Reset  ' : 'Created'}  ${role.padEnd(5)}  ${email} / ${password}`);
}
