import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

export async function checkStartup(browser,base,audit){
 const fixture=JSON.parse(readFileSync(new URL('../test-output/session.json',import.meta.url),'utf8'));
 for(const width of [320,1440])for(const language of ['de','en']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  let release;
  const hold=new Promise(resolve=>{release=resolve;});
  try{
   await context.addCookies([{name:fixture.name,value:fixture.value,url:base,httpOnly:true,sameSite:'Lax'}]);
   await context.addInitScript(value=>localStorage.setItem('kontor-language',value),language);
   const page=await context.newPage(),calls=[],errors=[];
   await page.clock.install();
   page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))calls.push(new URL(r.url()).pathname);});
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/api/bootstrap',async route=>{await hold;await route.continue();});
   await page.goto(base);
   await page.waitForFunction(()=>document.querySelector('#startup-message')?.textContent.includes(document.documentElement.lang==='en'?'Connecting':'Verbindung'));
   assert.equal(await page.locator('#login').isVisible(),true);
   assert.equal(await page.locator('.loading-spinner').evaluate(el=>getComputedStyle(el).animationName),'none');
   assert.equal(await page.locator('#startup-signin').isVisible(),false);
   assert.equal(await page.locator('#login-password').count(),0);
   await audit(page,`startup-${width}-${language}`,page);
   release();await page.waitForSelector('#shell:not(.hidden)');
   assert.equal(await page.locator('#login').isVisible(),false);
   assert.equal(calls.filter(path=>path==='/api/bootstrap').length,1);
   for(const redundant of ['/api/session','/api/state','/api/catalog','/api/requests'])assert.equal(calls.includes(redundant),false,`Startup must not fetch ${redundant}`);
   assert.deepEqual(errors,[]);
   const compact=page.waitForResponse(r=>r.url()===`${base}/api/bootstrap?catalog=0`);
   await page.clock.runFor(8001);
   const payload=await(await compact).json();
   assert.equal(Object.hasOwn(payload.state,'catalog'),false);
   await page.locator('nav [data-page="catalog"]').click();await page.waitForSelector('.item-card');
  }finally{release();await context.close();}
 }
 // The shell displays the spinner even before the application module arrives.
 {
  const context=await browser.newContext();let release;const hold=new Promise(resolve=>{release=resolve;});
  try{
   const page=await context.newPage();
   await page.route('**/app.js?*',async route=>{await hold;await route.continue();});
   await page.goto(base,{waitUntil:'commit'});await page.waitForSelector('.loading-spinner');
   assert.equal(await page.locator('#startup-title').textContent(),'Dein Kontor wird geladen.');
   release();await page.waitForSelector('#shell:not(.hidden)');
  }finally{release();await context.close();}
 }
 // Transient proxy failures are retried without a navigation or clearing storage.
 {
  const context=await browser.newContext();
  try{
   const page=await context.newPage();await page.clock.install();let attempts=0,documents=0;
   await page.addInitScript(()=>localStorage.setItem('startup-test-plan','keep'));
   page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())documents++;});
   await page.route('**/api/bootstrap',route=>++attempts<3?route.fulfill({status:503,contentType:'text/html',body:'Temporarily unavailable'}):route.continue());
   await page.goto(base);await page.waitForFunction(()=>document.querySelector('#startup-message').textContent.includes('automatisch erneut'));
   await page.clock.runFor(1500);await page.waitForFunction(()=>document.querySelector('#startup-message').textContent.includes('automatisch erneut'));
   await page.clock.runFor(2500);await page.waitForSelector('#shell:not(.hidden)');
   assert.equal(attempts,3);assert.equal(documents,1);
   assert.equal(await page.evaluate(()=>localStorage.getItem('startup-test-plan')),'keep');
  }finally{await context.close();}
 }
 for(const status of [401,403,404,429]){
  const context=await browser.newContext();
  try{
   const page=await context.newPage();await page.clock.install();let attempts=0;
   await page.route('**/api/bootstrap',route=>++attempts===1?route.fulfill({status,headers:{'Retry-After':'20'},json:{error:'Fixture'}}):route.continue());
   await page.goto(base);
   if(status===429){
    await page.waitForFunction(()=>document.querySelector('#startup-message').textContent.includes('automatisch erneut'));
    await page.clock.runFor(19000);assert.equal(attempts,1);
    await page.clock.runFor(1500);await page.waitForSelector('#shell:not(.hidden)');assert.equal(attempts,2);
   }else{
    await page.waitForSelector('#login-form[data-stopped]');
    assert.equal(await page.locator('#startup-signin').isVisible(),status!==404);
    assert.equal(await page.locator('.loading-spinner').isVisible(),false);
    await page.clock.runFor(60000);assert.equal(attempts,1,'Permanent failures must not loop');
   }
  }finally{await context.close();}
 }
 // Offline startup waits for reconnection, with no repeated requests.
 {
  const context=await browser.newContext();
  try{
   const page=await context.newPage();await page.clock.install();let attempts=0,available=false;
   await page.route('**/api/bootstrap',route=>{attempts++;return available?route.continue():route.abort();});
   await page.goto(base);await page.waitForFunction(()=>document.querySelector('#startup-message').textContent.includes('automatisch erneut'));
   await context.setOffline(true);await page.waitForFunction(()=>document.querySelector('#startup-message').textContent.includes('offline'));
   await page.clock.runFor(60000);assert.equal(attempts,1);
   available=true;await context.setOffline(false);await page.clock.runFor(1);await page.waitForSelector('#shell:not(.hidden)');assert.equal(attempts,2);
  }finally{await context.close();}
 }
 // Paused tabs must not hammer the server during an outage.
 {
  const context=await browser.newContext();
  try{
   const page=await context.newPage();await page.clock.install();let attempts=0;
   await page.route('**/api/bootstrap',route=>++attempts===1?route.fulfill({status:503,json:{error:'Unavailable'}}):route.continue());
   await page.goto(base);await page.waitForFunction(()=>document.querySelector('#startup-message').textContent.includes('automatisch erneut'));
   await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));});
   await page.clock.runFor(60000);assert.equal(attempts,1);
   await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'));});
   await page.clock.runFor(1);await page.waitForSelector('#shell:not(.hidden)');assert.equal(attempts,2);
  }finally{await context.close();}
 }
 // A hung connection has a real deadline; the next attempt can recover.
 {
  const context=await browser.newContext();let release;const hold=new Promise(resolve=>{release=resolve;});
  try{
   const page=await context.newPage();let attempts=0;
   await page.route('**/api/bootstrap',async route=>{if(++attempts===1){await hold;await route.abort().catch(()=>{});}else await route.continue();});
   await page.goto(base);
   await page.waitForFunction(()=>document.querySelector('#startup-message').textContent.includes('automatisch erneut'),{},{timeout:20000});
   release();await page.waitForSelector('#shell:not(.hidden)');assert.equal(attempts,2);
  }finally{release();await context.close();}
 }
 console.log('Startup: visible before JS, one request, compact polling, DE/EN reduced-motion loading, automatic retries, Retry-After, offline/hidden recovery, real timeout and permanent-error handling passed.');
}
