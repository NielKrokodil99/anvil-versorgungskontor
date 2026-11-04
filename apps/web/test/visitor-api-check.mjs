import release from '../lib/release.json' with { type: 'json' };
import assert from 'node:assert/strict';

const base=process.env.TEST_SITE_URL||'http://127.0.0.1:5173';
const request=(path,method='GET')=>fetch(base+path,{method,redirect:'manual',headers:method==='POST'?{'Content-Type':'application/json'}:{},body:method==='POST'?'{}':undefined});
const page=await request('/');
assert.equal(page.status,200,'A visitor must not be redirected to sign-in');
assert.equal(page.headers.get('location'),null);
const versionResponse = await fetch(`${base}/api/version`);
  assert.equal(versionResponse.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await versionResponse.json(), release);
  const htmlResponse = await fetch(base);
  assert.equal(htmlResponse.headers.get('cache-control'), 'no-store');
  assert.ok((await htmlResponse.text()).includes(`/style.css?v=${release.buildId}`));
  for (const asset of ['app.js', 'i18n.js', 'update-notice.js', 'style.css', 'planner/index.html']) {
    const response = await fetch(`${base}/${asset}?v=${release.buildId}`);
    assert.equal(response.status, 200, asset);
    assert.equal(response.headers.get('cache-control'), 'no-cache', asset);
  }
  const session=await request('/api/session');
assert.equal(session.status,200);
assert.deepEqual(await session.json(),{authenticated:false,admin:false,requester:false,canClaim:false});
const catalogResponse=await request('/api/catalog');
assert.equal(catalogResponse.status,200);
const catalog=await catalogResponse.json();
assert.deepEqual(Object.keys(catalog).sort(),['catalog','recipes']);
assert.ok(catalog.catalog.length>0&&catalog.recipes.length>0);
assert.equal((await fetch(base+'/planner/index.html')).status,200);
const structureIcon=await fetch(base+'/art/structures/IconWall.png');
assert.equal(structureIcon.status,200);
assert.equal(structureIcon.headers.get('content-type'),'image/png');
assert.equal((await fetch(base+'/art/structures/missing.png')).status,404);
const itemIcon=await fetch(base+'/art/items/IconCookedBread.png');
assert.equal(itemIcon.status,200);
assert.equal(itemIcon.headers.get('content-type'),'image/png');
assert.equal((await fetch(base+'/art/items/missing.png')).status,404);
// The sandboxed planner (opaque origin) imports three.js and fetches optional models cross-origin.
const threeModule=await fetch(base+'/vendor/three/build/three.module.min.js');
assert.equal(threeModule.status,200);
assert.equal(threeModule.headers.get('content-type'),'text/javascript; charset=utf-8');
assert.equal(threeModule.headers.get('access-control-allow-origin'),'*');
const viewerModule=await fetch(base+'/model-viewer.js');
assert.equal(viewerModule.status,200);
assert.equal(viewerModule.headers.get('access-control-allow-origin'),'*');
assert.equal((await fetch(base+'/vendor/three/package.json')).status,404);
assert.equal((await fetch(base+'/models/structures/Missing.gltf')).status,404);
for(const [path,method] of [
 ['/api/state','GET'],['/api/export','GET'],['/api/bot/download','GET'],
 ['/api/orders','POST'],['/api/clans','POST'],['/api/discord/prepare','POST']
])assert.equal((await request(path,method)).status,401,`${path} must remain protected`);
assert.equal((await request('/api/bridge','POST')).status,403);
console.log('Besucherzugang geprüft: Website, Sitzung, Katalog und Planer ohne Anmeldung; Aufträge, Clans, Export, Bot-Paket und Bot-Einrichtung weiterhin geschützt.');
