import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync}from'node:fs';
import vm from 'node:vm';
import {preparePlanner,THREE_FILES,THREE_MODULE}from'../scripts/prepare-planner.mjs';
const original=readFileSync(new URL('../resources/planner-original.html',import.meta.url),'utf8').replaceAll('\r\n','\n');
const script=original.split('<script>')[1].split('</script>')[0];
function calculation(list){const prefix=script.slice(0,script.indexOf('/* Darstellung: Bauliste */'));return vm.runInNewContext(prefix+`;S.list=${JSON.stringify(list)};S.choice={};S.raw=[];S.opts.round=true;const result=plan();JSON.stringify({base:[...result.base],steps:result.steps.map(s=>({item:s.c,runs:s.runs,need:s.need,seconds:s.runs*s.r.t}))})`,{localStorage:{getItem:()=>null,setItem:()=>{}}});}
test('The supplied planner data is preserved exactly',()=>{const counts=preparePlanner();assert.deepEqual(counts,{items:192,recipes:164,structures:335,stamp:'02.11.2026'});const generated=readFileSync(new URL('../public/planner/index.html',import.meta.url),'utf8');const originalData=JSON.parse(script.slice(script.indexOf('const DATA = ')+13,script.indexOf('\nconst D = DATA')).trim().replace(/;$/,''));const generatedData=JSON.parse(generated.slice(generated.indexOf('const DATA=')+11,generated.indexOf('\nconst translations=')).trim().replace(/;$/,''));assert.deepEqual(generatedData,originalData);assert.ok(!generated.includes('fonts.googleapis.com'));new vm.Script(generated.split('<script>')[1].split('</script>')[0]);});
test('A simple crafting order shows the original ingredient and time requirements',()=>{const result=JSON.parse(calculation([{t:'i',id:'KnifeFlint',q:3}]));assert.deepEqual(Object.fromEntries(result.base),{ResourceBranches:6,ResourceFlint:3});assert.deepEqual(result.steps,[{item:'KnifeFlint',runs:3,need:3,seconds:45}]);});
test('Shared ingredient demand combines multiple entries without changing their costs',()=>{const result=JSON.parse(calculation([{t:'i',id:'KnifeFlint',q:3},{t:'i',id:'SpearFlint',q:2}]));assert.deepEqual(Object.fromEntries(result.base),{ResourceBranches:12,ResourceFlint:7});assert.equal(result.steps.reduce((sum,s)=>sum+s.seconds,0),75);});
test('Structure images are local wiki PNGs for known structures and render in the sandboxed planner',()=>{
 const {source,images}=JSON.parse(readFileSync(new URL('../ui/planner/structure-images.json',import.meta.url),'utf8'));
 assert.equal(source,'https://anvilempires.wiki.gg/wiki/Structures');
 const data=JSON.parse(script.slice(script.indexOf('const DATA = ')+13,script.indexOf('\nconst D = DATA')).trim().replace(/;$/,'')),codes=new Set(data.structures.map(s=>s.code));
 const directory=new URL('../public/art/structures/',import.meta.url),png=Buffer.from([137,80,78,71,13,10,26,10]);
 for(const [code,file] of Object.entries(images)){assert.ok(codes.has(code),code);assert.match(file,/^[A-Za-z0-9_-]+\.png$/);assert.ok(readFileSync(new URL(file,directory)).subarray(0,8).equals(png),file);}
 assert.deepEqual(readdirSync(directory).sort(),[...new Set(Object.values(images))].sort());
 assert.ok(Object.keys(images).length>=280);
 const generated=readFileSync(new URL('../public/planner/index.html',import.meta.url),'utf8');
 assert.match(generated,/img-src data: blob: 'self';/);
 assert.ok(generated.includes('const STRUCTURE_IMAGES={'));
 const helper=readFileSync(new URL('../ui/planner/structure-images.js',import.meta.url),'utf8');
 const [wall,unknown]=vm.runInNewContext(`const STRUCTURE_IMAGES=${JSON.stringify(images)};${helper};[structImg({code:'Wall'}),structImg({code:'NoSuchStructure'})]`,{document:{addEventListener(){}},HTMLImageElement:class{}});
 assert.equal(wall,'<img class="sicon" src="/art/structures/IconWall.png" alt="" width="40" height="40" loading="lazy" decoding="async">');
 assert.equal(unknown,'<span class="sicon none" aria-hidden="true"></span>');
});
test('Structure details offer image and 3D-model tabs backed by same-origin three.js modules',()=>{
 preparePlanner();
 const generated=readFileSync(new URL('../public/planner/index.html',import.meta.url),'utf8');
 assert.match(generated,/script-src 'unsafe-inline' 'self' 'wasm-unsafe-eval';/);
 assert.match(generated,/connect-src 'self';/);
 assert.ok(!generated.includes('importmap'),'the vendored add-ons import three.js by path, so no import map is needed');
 for(const file of THREE_FILES){
  const served=readFileSync(new URL('../public/vendor/three/'+file,import.meta.url)),source=readFileSync(new URL('../node_modules/three/'+file,import.meta.url));
  if(!file.startsWith('examples/')){assert.ok(served.equals(source),file);continue;}
  // Only the bare 'three' specifier differs from the npm package.
  assert.equal(served.toString('utf8'),source.toString('utf8').replaceAll("from 'three';",`from '${THREE_MODULE}';`),file);
  assert.ok(!/from ['"]three['"]/.test(served.toString('utf8')),file);
 }
 const viewer=readFileSync(new URL('../public/model-viewer.js',import.meta.url),'utf8');
 assert.equal(viewer,readFileSync(new URL('../ui/model-viewer.mjs',import.meta.url),'utf8'));
 for(const specifier of viewer.matchAll(/from '([^']+)'/g))assert.match(specifier[1],/^\/vendor\/three\/(build|examples\/jsm)\//);
 assert.equal(generated.split('structMedia(nd.s').length-1,2,'both graph inspectors show structure media');
 const helper=readFileSync(new URL('../ui/planner/structure-models.js',import.meta.url),'utf8');
 const context={document:{addEventListener(){},body:{}},MutationObserver:class{observe(){}},t:s=>s,STRUCTURE_IMAGES:{Wall:'IconWall.png'}};
 const [wall,unknown]=vm.runInNewContext(`${helper};[structMedia({code:'Wall',name:'Wall'},3),structMedia({code:'Nope',name:'<Nope>'},null)]`,context);
 assert.match(wall,/role="tablist"/);
 assert.match(wall,/data-media="img"[^>]*>Bild</);
 assert.match(wall,/data-media="3d"[^>]*>3D-Modell</);
 assert.match(wall,/aria-selected="true" tabindex="0" data-media="img"/);
 assert.match(wall,/src="\/art\/structures\/IconWall.png"/);
 assert.match(wall,/data-tier="3"/);
 assert.match(unknown,/kein Wiki-Bild/);
 assert.ok(!unknown.includes('<Nope>'));
});
