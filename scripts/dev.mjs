#!/usr/bin/env node
// `npm run dev`: runs `next dev` (extra arguments are passed on) and prints the
// local test credentials once it is ready, so startup output doesn't bury them.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';
import { DEV_USERS, PB_URL, isLocalUrl, passwordSignIn } from './dev-credentials.mjs';

const color = process.stdout.isTTY && !process.env.NO_COLOR;
const bold = (s) => (color ? `\x1b[1m${s}\x1b[0m` : s);
const yellow = (s) => (color ? `\x1b[33m${s}\x1b[0m` : s);

// stdout is piped to detect readiness, so tell Next.js to keep its colors.
const child = spawn('./node_modules/.bin/next', ['dev', ...process.argv.slice(2)], {
  stdio: ['inherit', 'pipe', 'inherit'],
  env: color ? { ...process.env, FORCE_COLOR: '1' } : process.env,
});

// Returns '' when the account works, otherwise what to do about it.
async function accountProblem({ email, password }) {
  // With `dev:all`, PocketBase may still be starting.
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      const res = await passwordSignIn('users', email, password);
      if (res.ok) return '';
      if (res.status === 403) return 'password sign-in is disabled';
      return 'not created yet: run `npm run seed`';
    } catch {
      await sleep(500);
    }
  }
  return 'PocketBase is not running: run `npm run pocketbase`';
}

async function printCredentials(appUrl) {
  // Never send or advertise the test accounts against a remote PocketBase.
  if (!isLocalUrl(PB_URL)) return;
  const problems = await Promise.all(DEV_USERS.map(accountProblem));
  const lines = DEV_USERS.map(({ role, email, password }, i) => {
    const note = problems[i] && `  ${yellow(`(${problems[i]})`)}`;
    return `  ${role.padEnd(9)} ${email} / ${password}${note}`;
  });
  console.log(
    ['', bold('  Dev test credentials'), `  Sign in   ${appUrl}/login`, ...lines, `  DB admin  ${PB_URL}/_/`, ''].join('\n')
  );
}

let output = '';
let printed = false;
child.stdout.on('data', (chunk) => {
  process.stdout.write(chunk);
  if (printed) return;
  output += stripVTControlCharacters(chunk.toString());
  if (/Ready in/.test(output)) {
    printed = true;
    const appUrl = output.match(/Local:\s+(\S+)/)?.[1] ?? 'http://localhost:3000';
    printCredentials(appUrl).catch((err) => console.warn(`Could not print dev credentials: ${err.message}`));
  }
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
