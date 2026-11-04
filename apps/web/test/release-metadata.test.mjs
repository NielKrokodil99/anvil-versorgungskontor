import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { releaseMetadata } from '../scripts/release-metadata.mjs';
import { createApplication } from '../lib/server/application.mjs';
import release from '../lib/release.json' with { type: 'json' };

test('build identity is reproducible, ignores generated outputs and detects source/version changes', () => {
  const path = mkdtempSync(join(tmpdir(), 'kontor-version-'));
  const root = pathToFileURL(path + '/');
  const write = (name, content) => writeFileSync(new URL(name, root), content);
  try {
    for (const name of ['app', 'bot', 'db', 'lib', 'scripts', 'server', 'ui', 'worker', 'resources', 'public/art']) mkdirSync(new URL(name, root), { recursive: true });
    for (const name of ['package-lock.json', 'prepare-source.mjs', 'public/_headers']) write(name, 'fixture\n');
    write('package.json', JSON.stringify({ version: '0.3.0' }));
    write('ui/test.js', 'original\n');
    const first = releaseMetadata(root);
    assert.equal(first.version, '0.3.0');
    assert.match(first.buildId, /^[a-f0-9]{20}$/);
    write('ui/test.js', 'original\r\n');
    write('lib/release.json', '{"ignored":true}');
    assert.deepEqual(releaseMetadata(root), first);
    write('ui/test.js', 'changed\n');
    assert.notEqual(releaseMetadata(root).buildId, first.buildId);
    write('ui/test.js', 'original\n');
    write('package.json', JSON.stringify({ version: '0.3.1' }));
    assert.notEqual(releaseMetadata(root).buildId, first.buildId);
  } finally { rmSync(path, { recursive: true, force: true }); }
});

test('version endpoint exposes only release metadata without calling auth or storage', async () => {
  const unavailable = () => { throw Error('Must not access private services'); };
  const handler = createApplication({ env: {}, store: { read: unavailable }, getAuth: unavailable });
  const response = await handler(new Request('http://localhost/api/version'));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), release);
  assert.deepEqual(releaseMetadata(), release);
});


test('anonymous startup needs no domain storage and exposes no private state', async()=>{
 const unavailable=()=>{throw Error('Unexpected private access');};
 const handler=createApplication({env:{},store:{read:unavailable,initialize:unavailable},getAuth:unavailable});
 const response=await handler(new Request('http://localhost/api/bootstrap'));
 assert.equal(response.status,200);
 const data=await response.json();
 assert.deepEqual(data.access,{authenticated:false,admin:false,requester:false,canClaim:false});
 assert.deepEqual(data.state.orders,[]);assert.deepEqual(data.state.clans,[]);
 assert.equal(Object.hasOwn(data.state,'settings'),false);
 assert.ok(data.state.catalog.length);
});
