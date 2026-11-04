import { spawnSync } from 'node:child_process';
import { contract } from './auth-contract.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createNodeRuntime } from '../server/runtime.mjs';
import { authConfig } from '../lib/server/config.mjs';
import { membership } from '../lib/server/auth.mjs';
import { testEnv, discordFixture } from './auth-fixture.mjs';

test('configuration and guild membership fail closed', async () => {
  const env = testEnv(), config = authConfig(env);
  assert.throws(() => authConfig({ ...env, DISCORD_ALLOWED_ROLE_IDS: '' }));
  assert.throws(() => authConfig({ ...env, BETTER_AUTH_URL: 'http://public.example.test' }));
  assert.equal(await membership(config, '444444444444444444', 'token', async () => new Response('', { status: 404 })), false);
  await assert.rejects(membership(config, '444444444444444444', 'token', async () => Response.json({ roles: config.roles })), { status: 503 });
  await assert.rejects(membership(config, '444444444444444444', 'token', async () => new Response('', { status: 429 })), { status: 503 });
});

test('SQLite: real Better Auth sessions, roles, API isolation, concurrency, and persistent restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'kontor-auth-'));
  const env = testEnv({ SQLITE_PATH: join(directory, 'state.sqlite') }), fixture = discordFixture(env);
  let runtime = await createNodeRuntime(env, fixture);
  try {
    await runtime.migrate(); await runtime.migrate();
    await contract(runtime, env, fixture);
    const backupPath = join(directory, 'backup.sqlite');
    const backup = spawnSync(process.execPath, ['server/backup.mjs', backupPath], { env: { ...process.env, SQLITE_PATH: env.SQLITE_PATH, DATABASE_PROVIDER: 'sqlite' }, encoding: 'utf8' });
    assert.equal(backup.status, 0, backup.stderr);
    const restored = await createNodeRuntime({ ...env, SQLITE_PATH: backupPath }, fixture);
    try {
      await restored.migrate();
      assert.equal((await restored.store.read()).payload, (await runtime.store.read()).payload);
    } finally { await restored.close(); }
    await runtime.close();
    runtime = await createNodeRuntime(env, fixture);
    await runtime.migrate();
    assert.ok(JSON.parse((await runtime.store.read()).payload).orders.length > 0);
  } finally { await runtime.close(); rmSync(directory, { recursive: true, force: true }); }
});

test('PostgreSQL runs the same contract when TEST_POSTGRES_URL is provided', { skip: !process.env.TEST_POSTGRES_URL }, async () => {
  const env = testEnv({ DATABASE_PROVIDER: 'postgres', DATABASE_URL: process.env.TEST_POSTGRES_URL }), fixture = discordFixture(env);
  const runtime = await createNodeRuntime(env, fixture);
  try { await runtime.migrate(); await runtime.migrate(); await contract(runtime, env, fixture); }
  finally { await runtime.close(); }
});
