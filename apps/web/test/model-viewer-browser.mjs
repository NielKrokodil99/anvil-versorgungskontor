import assert from 'node:assert/strict';

// The extracted structure models are not committed, so the 3D viewer is exercised with tiny generated boxes
// served through request interception. Responses carry Access-Control-Allow-Origin because the planner
// sandbox has an opaque origin.
const cors={'Access-Control-Allow-Origin':'*'};
function fixtureBuffer(){
 const positions=new Float32Array([-0.5,0,-0.5, 0.5,0,-0.5, 0.5,1,-0.5, -0.5,1,-0.5, -0.5,0,0.5, 0.5,0,0.5, 0.5,1,0.5, -0.5,1,0.5]);
 const indices=new Uint16Array([0,2,1,0,3,2, 4,5,6,4,6,7, 0,1,5,0,5,4, 3,7,6,3,6,2, 0,4,7,0,7,3, 1,2,6,1,6,5]);
 return Buffer.concat([Buffer.from(positions.buffer),Buffer.from(indices.buffer)]);
}
function fixtureModel(scale,color){
 return JSON.stringify({asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,scale}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1,material:0}]}],
  materials:[{pbrMetallicRoughness:{baseColorFactor:color,metallicFactor:0,roughnessFactor:0.9}}],buffers:[{uri:'Fixture.bin',byteLength:168}],
  bufferViews:[{buffer:0,byteOffset:0,byteLength:96,target:34962},{buffer:0,byteOffset:96,byteLength:72,target:34963}],
  accessors:[{bufferView:0,componentType:5126,count:8,type:'VEC3',min:[-0.5,0,-0.5],max:[0.5,1,0.5]},{bufferView:1,componentType:5123,count:36,type:'SCALAR'}]});
}
async function serveFixtures(context,{slowTier1=false}={}){
 const tiers={t1:'Fixture-t1.gltf',t2:'Fixture-t2.gltf'};
 await context.route('**/models/structures/index.json',route=>route.fulfill({json:{source:'fixture',models:{Catapult:tiers,Wall:tiers,Gate:tiers,Furnace:tiers}},headers:cors}));
 await context.route('**/models/structures/Fixture.bin',route=>route.fulfill({body:fixtureBuffer(),contentType:'application/octet-stream',headers:cors}));
 await context.route('**/models/structures/Fixture-t2.gltf',route=>route.fulfill({body:fixtureModel([2,0.6,0.8],[0.3,0.5,0.8,1]),contentType:'model/gltf+json',headers:cors}));
 await context.route('**/models/structures/Fixture-t1.gltf',async route=>{
  if(slowTier1)await new Promise(resolve=>setTimeout(resolve,2500));
  await route.fulfill({body:fixtureModel([1,1.5,1],[0.8,0.55,0.3,1]),contentType:'model/gltf+json',headers:cors}).catch(()=>{});
 });
}
const shown=canvas=>canvas.evaluate(element=>element.dataset.model||'');

export async function checkModelViewer(browser,base,audit){
 const errors=[];
 // Without installed models the goods dialog shows only the image: no tab bar, no dead 3D tab.
 {
  const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  try{
   await context.route('**/models/structures/index.json',route=>route.fulfill({status:404,body:'Not found'}));
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   await page.goto(`${base}/#catalog`);
   await page.waitForSelector('[data-item="Catapult"]');
   const manifest=page.waitForResponse('**/models/structures/index.json');
   await page.locator('[data-item="Catapult"]').click();
   await page.waitForSelector('dialog[open] .imedia-img');
   await manifest;await page.waitForTimeout(200);
   assert.equal(await page.locator('dialog[open] .imedia-tabs').isVisible(),false,'tab bar stays hidden without models');
   assert.equal(await page.locator('dialog[open] [data-imedia="3d"]').isVisible(),false,'no clickable 3D tab without models');
  }finally{await context.close();}
 }
 for(const language of ['de','en']){
  const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  try{
   await context.addInitScript(value=>localStorage.setItem('kontor-language',value),language);
   await serveFixtures(context,{slowTier1:true});
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   await page.goto(`${base}/#catalog`);
   await page.waitForSelector('[data-item="Catapult"]');
   await page.locator('[data-item="Catapult"]').click();
   await page.waitForSelector('dialog[open] .imedia-tabs:not([hidden])');
   // Selecting tier 2 while tier 1 is still downloading must keep tier 2 on screen.
   const slow=page.waitForRequest('**/models/structures/Fixture-t1.gltf');
   await page.locator('dialog[open] [data-imedia="3d"]').click();
   await slow;
   await page.locator('dialog[open] [data-imodel-tier="t2"]').click();
   const canvas=page.locator('dialog[open] .imodel-view canvas');
   await page.waitForFunction(()=>document.querySelector('dialog[open] .imodel-view canvas')?.dataset.model?.endsWith('Fixture-t2.gltf'));
   await page.waitForResponse('**/models/structures/Fixture-t1.gltf');await page.waitForTimeout(500);
   assert.match(await shown(canvas),/Fixture-t2\.gltf$/,'a slower, older tier download must not replace the selected tier');
   assert.equal(await page.locator('dialog[open] [data-imodel-tier="t2"]').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('dialog[open] .imodel-status').textContent(),'');
   // Keyboard: the focused canvas rotates, zooms and pans; Home restores the initial view; instructions are linked.
   const help=await canvas.getAttribute('aria-describedby');
   assert.match(await page.locator(`#${help}`).textContent(),language==='en'?/arrow keys rotate/:/Pfeiltasten drehen/);
   await canvas.focus();
   // Start from a keyboard action so the focus ring is already drawn in every compared screenshot.
   await page.keyboard.press('Home');await page.waitForTimeout(150);
   const view=()=>canvas.screenshot();
   const initial=await view();
   for(const keys of [['ArrowLeft','ArrowLeft'],['ArrowUp'],['+','+'],['Shift+ArrowRight']]){
    const before=await view();for(const key of keys)await page.keyboard.press(key);await page.waitForTimeout(150);
    assert.ok(!before.equals(await view()),`${keys.join(' ')} changes the view`);
   }
   await page.keyboard.press('Home');await page.waitForTimeout(150);
   assert.ok(initial.equals(await view()),'Home restores the initial view');
   assert.equal(await page.locator('dialog').evaluate(el=>el.open),true,'viewer keys do not close the dialog');
   await audit(page,`model-viewer-1440-${language}`,page);
  }finally{await context.close();}
 }
 // The sandboxed planner loads the same viewer module cross-origin and links the keyboard instructions.
 {
  const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  try{
   await serveFixtures(context);
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   await page.goto(`${base}/#planner`);
   const frame=await (await page.waitForSelector('#planner-frame')).contentFrame();
   await frame.waitForSelector('#graph .gn.struct');
   assert.equal(await frame.evaluate(()=>origin),'null');
   // Use the keyboard inside the planner: pointer clicks after scrolling the tall iframe intermittently miss.
   await frame.locator('#graph .gn.struct').first().focus();await page.keyboard.press('Enter');
   await frame.locator('#inspect .smedia [data-media="3d"]').focus();await page.keyboard.press('Enter');
   await frame.waitForFunction(()=>document.querySelector('#inspect .smodel-view canvas')?.dataset.model?.endsWith('.gltf'));
   const canvas=frame.locator('#inspect .smodel-view canvas'),help=await canvas.getAttribute('aria-describedby');
   assert.match(await frame.locator(`#${help}`).textContent(),/Pfeiltasten drehen/);
   await canvas.focus();await page.keyboard.press('Home');await page.waitForTimeout(150);const before=await canvas.screenshot();
   await page.keyboard.press('ArrowRight');await page.waitForTimeout(150);
   assert.ok(!before.equals(await canvas.screenshot()),'planner viewer rotates with the keyboard');
   await audit(frame,'planner-model-viewer-1440-de');
  }finally{await context.close();}
 }
 assert.deepEqual(errors,[]);
 console.log('3D viewer: hidden tabs without models, stale tier downloads discarded, keyboard rotate/zoom/pan/reset with linked instructions in the goods dialog (DE/EN) and the sandboxed planner passed.');
}
