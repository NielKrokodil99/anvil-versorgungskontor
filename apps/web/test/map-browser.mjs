import assert from 'node:assert/strict';

// World map: embedded frame audits, mouse-operated zoom controls, an explicitly empty layer selection
// that survives a reload, and the Kontor accepting map state only from its own frame.
async function openMap(page,base,language){
 await page.goto(base);
 await page.waitForSelector('#shell:not(.hidden)');
 await page.locator(`[data-language="${language}"]`).click();
 await page.locator('nav [data-page="map"]').click();
 const frame=await (await page.waitForSelector('#map-frame')).contentFrame();
 await frame.waitForSelector('#layers li',{state:'attached'});
 await frame.waitForFunction(()=>fitted&&view.s>0);
 return frame;
}
const checkedLayers=frame=>frame.locator('#layers input[data-layer]:checked').count();

export async function checkMap(browser,base,audit){
 for(const width of [390,1440])for(const language of ['de','en']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  try{
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   let frame=await openMap(page,base,language);
   await audit(page,`map-host-${width}-${language}`,page);
   await audit(frame,`map-${width}-${language}`);
   // Zoom buttons work with real mouse clicks (the map must not capture their pointer events).
   const fit=await frame.evaluate(()=>view.s);
   await frame.locator('#zoom-in').click();
   await frame.waitForFunction(s=>view.s>s*1.4,fit);
   await frame.locator('#zoom-out').click();
   await frame.waitForFunction(s=>Math.abs(view.s-s)<s*0.01,fit);
   await frame.locator('#zoom-in').click();
   await frame.locator('#zoom-fit').click();
   await frame.waitForFunction(s=>Math.abs(view.s-s)<s*0.01,fit);
   if(width===1440){
    // "None" is a deliberate selection and must be restored as such, in the Kontor and standalone.
    await frame.locator('#layers-none').click();
    assert.equal(await checkedLayers(frame),0);
    await page.waitForFunction(()=>/(^|&)l=(&|$)/.test(localStorage.getItem('anvil-kontor-map-v1')||''));
    await page.reload();
    frame=await openMap(page,base,language);
    assert.equal(await checkedLayers(frame),0,'Empty layer selection survives a reload in the Kontor');
    assert.equal(await frame.evaluate(()=>Object.values(state.layers).some(Boolean)),false);
    await page.evaluate(()=>window.postMessage({type:'kontor-map-state',hash:'w=Forged'},'*'));
    await page.waitForTimeout(100);
    assert.ok(!(await page.evaluate(()=>localStorage.getItem('anvil-kontor-map-v1'))).includes('Forged'),'Only the map frame may report map state');
    await page.goto(`${base}/map/index.html?lang=${language}#w=Calligo02&l=&o=borders`);
    await page.waitForSelector('#layers li',{state:'attached'});
    assert.equal(await checkedLayers(page),0,'Standalone map restores an empty layer selection from the hash');
    await page.goto(`${base}/map/index.html?lang=${language}#w=Calligo01`);
    await page.reload();
    await page.waitForSelector('#layers li',{state:'attached'});
    assert.ok(await checkedLayers(page)>0,'A hash without a layer list keeps the default layers');
    assert.equal(await page.evaluate(()=>world.title),'Calligo01');
   }
   assert.deepEqual(errors,[],`Map runtime errors at ${width}px ${language}`);
  }finally{await context.close();}
 }
}
