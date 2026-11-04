import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { testEnv } from './auth-fixture.mjs';

// spawnSync blocks socket-close events during container restarts. Do not pool
// test connections across that lifecycle boundary. HTTP failures still fail.
const request = (url, options = {}) => fetch(url, { ...options, headers: { ...options.headers, Connection: 'close' } });

const project = `kontor-test-${process.pid}`;
const env = { ...process.env, ...testEnv({ BETTER_AUTH_URL: 'http://127.0.0.1:15173' }),
  PORT: '15173', BIND_ADDRESS: '127.0.0.1', DATABASE_PROVIDER: 'sqlite', DATABASE_URL: '',
  POSTGRES_PASSWORD: 'test-only-password', DISCORD_BOT_TOKEN: '', KONTOR_IMAGE: project };
const cwd = fileURLToPath(new URL('../../../', import.meta.url));
function docker(args) {
  const result = spawnSync('docker', ['compose', '--project-name', project, ...args], { cwd, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `docker compose ${args.join(' ')} failed`);
}
docker(['config', '--quiet']);
docker(['-f', 'compose.yaml', '-f', 'compose.postgres.yaml', 'config', '--quiet']);
try {
  docker(['up', '--build', '--detach', '--wait', 'web']);
  const base = env.BETTER_AUTH_URL;
  assert.equal((await request(`${base}/healthz`)).status, 200);
  assert.equal((await request(`${base}/`)).status, 200);
  assert.ok((await (await request(`${base}/api/catalog`)).json()).catalog.length);
  assert.equal((await request(`${base}/api/state`, { headers: { 'oai-authenticated-user-id': 'spoof' } })).status, 401);
  assert.equal((await request(`${base}/api/auth/get-access-token`, { method: 'POST' })).status, 404);
  docker(['restart', 'web']);
  docker(['up', '--detach', '--wait', 'web']);
  assert.equal((await request(`${base}/healthz`)).status, 200);
  console.log('Docker image, SQLite migration/restart, visitor and access boundaries passed.');
} finally { docker(['down', '--volumes', '--remove-orphans']); }
