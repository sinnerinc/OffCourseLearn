#!/usr/bin/env node
// Starts the local PocketBase for development with variables from `.env`
// loaded, so PocketBase hooks (e.g. OIDC_* in pb_hooks/oidc.pb.js) see the same
// config as in Docker. Variables already set in the shell take precedence.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const child = spawn('./pocketbase/pocketbase', ['serve', '--http=127.0.0.1:8090', ...process.argv.slice(2)], {
  stdio: 'inherit',
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
