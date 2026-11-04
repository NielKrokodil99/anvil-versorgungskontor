import { Miniflare } from 'miniflare';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from '../db/auth-schema.mjs';
import { createAuth } from '../lib/server/auth.mjs';
import { createWorkerApplication, d1Store } from '../db/d1-runtime.mjs';
import { testEnv, discordFixture } from './auth-fixture.mjs';
import { contract } from './auth-contract.mjs';

// Miniflare 5 uses explicit worker configurations and module manifests.
const mf = new Miniflare({
  enableDevRegistry: false,
  telemetry: { enabled: false },
  workers: [{ config: {
    name: 'kontor-contract',
    compatibilityDate: '2026-05-15',
    manifest: {
      mainModule: 'fixture.mjs',
      modulesRoot: fileURLToPath(new URL('./', import.meta.url)),
      modules: { 'fixture.mjs': { type: 'esm', contents: 'export default { fetch() { return new Response("test"); } }' } },
    },
    env: { DB: { type: 'd1', id: 'kontor-test' } },
  } }],
});
try {
  const DB = await mf.getD1Database('DB');
  const directory = new URL('../drizzle/', import.meta.url);
  for (const name of readdirSync(directory).filter(name => /^\d.*\.sql$/.test(name)).sort()) {
    const statements = readFileSync(new URL(name, directory), 'utf8').replaceAll('--> statement-breakpoint', '').split(';').map(sql => sql.trim()).filter(Boolean);
    await DB.batch(statements.map(sql => DB.prepare(sql)));
  }
  const env = { ...testEnv(), DB }, fixture = discordFixture(env);
  const runtime = { auth: createAuth(env, drizzle(DB), schema), handler: createWorkerApplication(env, fixture), store: d1Store(DB) };
  await contract(runtime, env, fixture);
  console.log('D1: migrations, Better Auth sessions, Discord role enforcement, OAuth state, concurrency and bridge contract passed.');
} finally { await mf.dispose(); }
