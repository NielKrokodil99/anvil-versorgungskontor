import assert from 'node:assert/strict';

const base=process.env.TEST_SITE_URL||'http://127.0.0.1:5173';
const request=(path,method='GET')=>fetch(base+path,{method,redirect:'manual',headers:method==='POST'?{'Content-Type':'application/json'}:{},body:method==='POST'?'{}':undefined});
const page=await request('/');
assert.equal(page.status,200,'A visitor must not be redirected to sign-in');
assert.equal(page.headers.get('location'),null);
const session=await request('/api/session');
assert.equal(session.status,200);
assert.deepEqual(await session.json(),{authenticated:false,admin:false});
const catalogResponse=await request('/api/catalog');
assert.equal(catalogResponse.status,200);
const catalog=await catalogResponse.json();
assert.deepEqual(Object.keys(catalog).sort(),['catalog','recipes']);
assert.ok(catalog.catalog.length>0&&catalog.recipes.length>0);
assert.equal((await fetch(base+'/planner/index.html')).status,200);
for(const [path,method] of [
 ['/api/state','GET'],['/api/export','GET'],['/api/bot/download','GET'],
 ['/api/orders','POST'],['/api/clans','POST'],['/api/discord/prepare','POST']
])assert.equal((await request(path,method)).status,401,`${path} must remain protected`);
assert.equal((await request('/api/bridge','POST')).status,403);
console.log('Besucherzugang geprüft: Website, Sitzung, Katalog und Planer ohne Anmeldung; Aufträge, Clans, Export, Bot-Paket und Bot-Einrichtung weiterhin geschützt.');
