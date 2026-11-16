import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import data from '../ui/prices/data.json' with {type:'json'};

test('imported simulation has complete names, valid prices and local attributed icons',()=>{
 assert.equal(data.items.length,248);
 assert.equal(new Set(data.items.map(item=>item.id)).size,248);
 assert.equal(new Set(data.items.map(item=>item.category)).size,14);
 assert.equal(data.items.filter(item=>item.images.length).length,184);
 const files=new Set(),png=Buffer.from([137,80,78,71,13,10,26,10]);
 for(const item of data.items){
  assert.ok(item.name.trim());assert.ok(item.note.trim());
  assert.ok(item.price===null||(Number.isFinite(item.price)&&item.price>=0));
  for(const image of item.images){
   assert.match(image.src,/^\/art\/prices\/price-[a-z0-9]+\.png$/);
   for(const link of [image.source,image.filePage])assert.equal(new URL(link).hostname,'anvilempires.wiki.gg');
   assert.ok(readFileSync(new URL('../public'+image.src,import.meta.url)).subarray(0,8).equals(png));
   files.add(image.src.split('/').at(-1));
  }
 }
 assert.deepEqual(readdirSync(new URL('../public/art/prices',import.meta.url)).sort(),[...files].sort());
 assert.equal(data.model.length,7);
});

test('Excel download is the original imported workbook',()=>{
 const original=readFileSync(new URL('../resources/prices/prices.xlsx',import.meta.url));
 assert.ok(original.subarray(0,2).equals(Buffer.from('PK')));
 assert.ok(original.equals(readFileSync(new URL('../public/prices.xlsx',import.meta.url))));
});
