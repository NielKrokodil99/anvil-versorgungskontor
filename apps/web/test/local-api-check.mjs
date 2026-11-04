import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:5173';
const { cookie }=JSON.parse(readFileSync(new URL('../test-output/session.json',import.meta.url),'utf8'));
const call=(path,method='GET',data,headers={})=>fetch(base+'/api'+path,{method,headers:{Cookie:cookie,'Content-Type':'application/json',...headers},body:data?JSON.stringify(data):undefined,redirect:'manual'});
assert.equal((await fetch(base+'/api/state',{redirect:'manual'})).status,401);
assert.equal((await call('/bridge','POST',{operation:'orders'})).status,403);
assert.equal((await call('/orders','POST',{}, {Origin:'https://fremde-seite.test'})).status,403);
const created=await call('/orders','POST',{clan_id:1,buyer_name:'API-Test',lines:[{item:'Barrel',quantity:2}],mode:'pickup',market:'Lokaler API-Test'});assert.equal(created.status,201);const order=await created.json();
const claims=await Promise.all([call(`/orders/${order.id}/action`,'POST',{action:'accept'}),call(`/orders/${order.id}/action`,'POST',{action:'accept'})]);assert.deepEqual(claims.map(r=>r.status).sort(),[200,409]);
const snapshot=await (await call('/state')).json();assert.equal(snapshot.orders.find(o=>o.id===order.id).status,'accepted');
const exported=await (await call('/export')).json();for(const forbidden of ['encryptedToken','SITES_SERVICE_TOKEN','BRIDGE_KEY','owner'])assert.ok(!Object.hasOwn(exported,forbidden));
assert.equal((await call('/bot/download')).status,400);assert.equal((await call('/discord/test','POST')).status,400);
console.log('Website-API geprüft: Anmeldung, Zugriffsschutz, gemeinsame Speicherung, gleichzeitige Annahme, Export und noch nicht konfigurierte Bot-Einrichtung.');

for(const asset of ['app.js','style.css','i18n.js','planner/index.html']){
 const response=await fetch(`${base}/${asset}`),etag=response.headers.get('etag');
 assert.ok(etag,`${asset} has a content validator`);
 const cached=await fetch(`${base}/${asset}`,{headers:{'If-None-Match':etag}});
 assert.equal(cached.status,304);assert.equal((await cached.arrayBuffer()).byteLength,0);
 assert.equal((await fetch(`${base}/${asset}`,{headers:{'If-None-Match':'"outdated"'}})).status,200);
 assert.equal((await fetch(`${base}/${asset}`,{method:'HEAD',headers:{'If-None-Match':`W/${etag}`}})).status,304);
}
assert.equal((await call('/bootstrap','GET',undefined,{'If-None-Match':'*'})).status,200,'Private bootstrap is always fresh');
console.log('Static asset revalidation returns 304; authenticated bootstrap remains no-store.');
