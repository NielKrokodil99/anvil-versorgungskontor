import release from '../lib/release.json' with { type: 'json' };
import prices from '../ui/prices/data.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { once } from 'node:events';
import { testEnv } from './auth-fixture.mjs';

const directory = mkdtempSync(join(tmpdir(), 'kontor-worker-'));
const base = 'http://127.0.0.1:18787';
const env = testEnv({ BETTER_AUTH_URL: base });
const cli = ['--import', './scripts/sites-env.mjs', './node_modules/wrangler/bin/wrangler.js'];
const flags = ['--config', 'dist/server/wrangler.json', '--local', '--persist-to', directory];
let child, output = '';
try {
  execFileSync(process.execPath, [...cli, 'd1', 'migrations', 'apply', 'DB', ...flags], { stdio: 'pipe' });
  const vars = Object.entries(env).filter(([key]) => key !== 'SQLITE_PATH').flatMap(([key, value]) => ['--var', `${key}:${value}`]);
  child = spawn(process.execPath, [...cli, 'dev', ...flags, '--ip', '127.0.0.1', '--port', '18787', '--inspector-port', '0', ...vars], { stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', chunk => { output += chunk; }); child.stderr.on('data', chunk => { output += chunk; });
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    if (child.exitCode !== null) throw new Error('Worker exited before startup.');
    if (await fetch(`${base}/api/session`).then(r => r.ok).catch(() => false)) { ready = true; break; }
    await delay(250);
  }
  assert.ok(ready, 'Built Worker must start');
  assert.equal((await fetch(base)).status, 200);
const versionResponse = await fetch(`${base}/api/version`);
  assert.equal(versionResponse.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await versionResponse.json(), release);
  const htmlResponse = await fetch(base);
  assert.equal(htmlResponse.headers.get('cache-control'), 'no-store');
  assert.ok((await htmlResponse.text()).includes(`/style.css?v=${release.buildId}`));
  for (const asset of ['app.js', 'i18n.js', 'update-notice.js', 'style.css', 'planner/index.html', 'prices.js', 'prices.xlsx']) {
    const response = await fetch(`${base}/${asset}?v=${release.buildId}`);
    assert.equal(response.status, 200, asset);
    assert.equal(response.headers.get('cache-control'), 'no-cache', asset);
  }
  const structureIcon = await fetch(`${base}/art/structures/IconWall.png`);
  assert.equal(structureIcon.status, 200);
  assert.equal(structureIcon.headers.get('content-type'), 'image/png');
  const itemIcon = await fetch(`${base}/art/items/IconCookedBread.png`);
  assert.equal(itemIcon.status, 200);
  assert.equal(itemIcon.headers.get('content-type'), 'image/png');
  const priceIcon = await fetch(base + prices.items.find(item => item.images.length).images[0].src);
  assert.equal(priceIcon.status, 200);
  assert.equal(priceIcon.headers.get('content-type'), 'image/png');
  assert.match((await fetch(`${base}/prices.xlsx`)).headers.get('content-type'), /spreadsheetml/);
  const threeModule = await fetch(`${base}/vendor/three/build/three.module.min.js`);
  assert.equal(threeModule.status, 200);
  assert.equal(threeModule.headers.get('access-control-allow-origin'), '*');
  const viewerModule = await fetch(`${base}/model-viewer.js`);
  assert.equal(viewerModule.status, 200);
  assert.equal(viewerModule.headers.get('access-control-allow-origin'), '*');
    assert.ok((await (await fetch(`${base}/api/catalog`)).json()).catalog.length);
  assert.equal((await fetch(`${base}/api/state`, { headers: { 'oai-authenticated-user-id': 'spoof' } })).status, 401);
  const denied = await fetch(`${base}/api/auth/get-access-token`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(denied.status, 404, await denied.clone().text());
  const bridge = await fetch(`${base}/api/bridge`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Kontor-Bridge-Key': env.BRIDGE_KEY }, body: JSON.stringify({ operation: 'orders' }) });
  assert.equal(bridge.status, 200);
  const login = await fetch(`${base}/api/auth/sign-in/social`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'discord', callbackURL: '/' }) });
  assert.equal(login.status, 200, await login.clone().text());
  const oauth = new URL((await login.json()).url);
  assert.equal(oauth.hostname, 'discord.com');
  assert.equal(oauth.searchParams.get('redirect_uri'), `${base}/api/auth/callback/discord`);
  assert.ok(oauth.searchParams.get('state'));
  assert.ok(oauth.searchParams.get('scope').includes('guilds.members.read'));
  console.log('Built Worker: UI/assets, D1 bridge, denied spoofed identity, and persisted OAuth initiation passed.');
} catch (error) {
  // Only disposable credentials were supplied, but do not print the runtime's binding dump.
  console.error('Built Worker smoke test failed:', error.message);

  process.exitCode = 1;
} finally {
  if (child && child.exitCode === null) {
    const closed = once(child, 'exit'); child.kill('SIGTERM');
    await Promise.race([closed, delay(5000)]);
    if (child.exitCode === null) { child.kill('SIGKILL'); await closed; }
  }
  if (process.exitCode) console.error(output.slice(output.indexOf('Ready on')));
  rmSync(directory, { recursive: true, force: true });
}
