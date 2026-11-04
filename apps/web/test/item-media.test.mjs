import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync}from'node:fs';
import vm from 'node:vm';
import {catalog}from'../lib/catalog.mjs';
import {readPlanner}from'../scripts/prepare-planner.mjs';
const media=JSON.parse(readFileSync(new URL('../ui/item-media.json',import.meta.url),'utf8'));
const helper=readFileSync(new URL('../ui/item-media.js',import.meta.url),'utf8');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function helpers(){
 const context={ITEM_MEDIA:{images:media.images,models:media.models},esc,t:s=>s,symbols:{Nahrung:'♨'},item:id=>catalog.find(i=>i.id===id),$:()=>null,document:{addEventListener(){}}};
 return vm.runInNewContext(`${helper};({itemThumb,itemSymbol,itemMedia})`,context);
}
test('Catalog goods have committed wiki PNG icons',()=>{
 assert.equal(media.source,'https://anvilempires.wiki.gg');
 const ids=new Set(catalog.map(i=>i.id)),directory=new URL('../public/art/items/',import.meta.url),png=Buffer.from([137,80,78,71,13,10,26,10]);
 for(const [id,file] of Object.entries(media.images)){assert.ok(ids.has(id),id);assert.match(file,/^[A-Za-z0-9_-]+\.png$/);assert.ok(readFileSync(new URL(file,directory)).subarray(0,8).equals(png),file);}
 assert.deepEqual(readdirSync(directory).sort(),[...new Set(Object.values(media.images))].sort());
 assert.ok(Object.keys(media.images).length>=catalog.length-5,'nearly every good has an icon');
});
test('Vehicles and siege engines point at planner building sites for their 3D models',()=>{
 const codes=new Set(readPlanner().data.structures.map(s=>s.code)),ids=new Set(catalog.map(i=>i.id));
 for(const [id,code] of Object.entries(media.models)){assert.ok(ids.has(id),id);assert.ok(codes.has(code),code);}
 assert.equal(media.models.Catapult,'Catapult');
 assert.equal(media.models['Hand Cart'],'Handcart');
 assert.equal(media.models['Trencher Bread'],undefined);
});
test('Orders and the catalog render icons, and image/3D tabs only where a model can apply',()=>{
 const {itemThumb,itemSymbol,itemMedia}=helpers();
 assert.equal(itemThumb('Trencher Bread'),'<img class="item-thumb" src="/art/items/IconCookedBread.png" alt="" loading="lazy" decoding="async" width="64" height="64">');
 assert.equal(itemThumb('No such good'),'');
 assert.match(itemSymbol({id:'Trencher Bread',category:'Nahrung'}),/^<span class="item-symbol item-pic"><img /);
 assert.equal(itemSymbol({id:'No such good',category:'Nahrung'}),'<span class="item-symbol">♨</span>');
 const bread=itemMedia('Trencher Bread'),catapult=itemMedia('Catapult');
 assert.ok(!bread.includes('role="tab'),'goods without a building site show only the image, without tabs');
 assert.match(bread,/<img class="imedia-img" src="\/art\/items\/IconCookedBread.png" alt="Brot"/);
 assert.match(catapult,/role="tablist" aria-label="Darstellung" hidden>/,'tabs wait for the model manifest');
 assert.match(catapult,/data-imedia="img"[^>]*>Bild</);
 assert.match(catapult,/data-imedia="3d">3D-Modell</);
 assert.match(catapult,/data-media-item="Catapult"/);
 assert.ok(!catapult.includes('role="tabpanel"'),'the panel becomes a tab panel only once the tabs are shown');
 assert.equal(itemMedia('No such good'),'');
});
test('The generated website embeds the goods media helper',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.ok(app.includes('const ITEM_MEDIA = {'));
 for(const name of ['function itemThumb(','function itemMedia(','hydrateItemMedia();',"import('/model-viewer.js')"])assert.ok(app.includes(name),name);
 assert.ok(app.includes('<strong class="good">${itemThumb(o.lines[0].item)}'),'order list shows the first good');
 assert.ok(app.includes('<span class="line-thumb">'),'order form shows the selected good');
});
