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
   await page.clock.runFor(61001);
   const compactResponse=await compact;
   assert.equal(compactResponse.request().headers()['x-kontor-background'],'1');
   // Browser virtual time does not advance the server's clock; it correctly defers this poll.
   assert.equal(compactResponse.status(),204);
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
 for(const status of [401,403,404,429,503]){
  const context=await browser.newContext();
  try{
   const page=await context.newPage();await page.clock.install();let attempts=0;
   await page.route('**/api/bootstrap',route=>++attempts===1?route.fulfill({status,headers:{'Retry-After':'20'},json:{error:'Fixture'}}):route.continue());
   await page.goto(base);
   if([429,503].includes(status)){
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
 // Signed-in polling must honor the same Discord delay as initial loading.
 {
  const context=await browser.newContext();
  try{
   await context.addCookies([{name:fixture.name,value:fixture.value,url:base,httpOnly:true,sameSite:'Lax'}]);
   await context.addInitScript(()=>localStorage.setItem('kontor-language','en'));
   const page=await context.newPage(),errors=[];let attempts=0;
   page.on('pageerror',error=>errors.push(error.message));
   await page.clock.install();
   await page.goto(base);await page.waitForSelector('#shell:not(.hidden)');
   await page.route('**/api/bootstrap?catalog=0',route=>{
    attempts++;
    return attempts===1?route.fulfill({status:503,headers:{'Retry-After':'20'},json:{code:'DISCORD_RATE_LIMITED',error:'Discord begrenzt gerade die Berechtigungsprüfungen. Wir versuchen es nach der Wartezeit erneut.'}}):route.fulfill({json:{access:{authenticated:true,admin:false,requester:false,canClaim:false},state:{orders:[],clans:[],discord:{configured:false,state:'nicht eingerichtet'}}}});
   });
   const failed=page.waitForResponse(r=>r.url().endsWith('/api/bootstrap?catalog=0'));
   await page.clock.runFor(61001);await (await failed).finished();
   await page.clock.runFor(19000);assert.equal(attempts,1,'Background polls must not contact the server during Retry-After');
   const recovered=page.waitForResponse(r=>r.url().endsWith('/api/bootstrap?catalog=0'));
   await page.clock.runFor(42000);await recovered;
   await page.waitForFunction(()=>document.querySelector('nav [data-page="settings"]').classList.contains('hidden'));
   assert.equal(attempts,2);assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
 // The startup screen identifies Discord rate limits in the selected language.
 {
  const context=await browser.newContext();
  try{
   await context.addInitScript(()=>localStorage.setItem('kontor-language','en'));
   const page=await context.newPage();await page.clock.install();let attempts=0;
   await page.route('**/api/bootstrap',route=>++attempts===1?route.fulfill({status:503,headers:{'Retry-After':'20'},json:{code:'DISCORD_RATE_LIMITED',error:'Discord begrenzt gerade die Berechtigungsprüfungen. Wir versuchen es nach der Wartezeit erneut.'}}):route.continue());
   await page.goto(base);await page.waitForFunction(()=>document.querySelector('#startup-message').textContent.includes('rate-limiting'));
   await page.clock.runFor(19000);assert.equal(attempts,1);
   await page.clock.runFor(1500);await page.waitForSelector('#shell:not(.hidden)');assert.equal(attempts,2);
  }finally{await context.close();}
 }
 // A failed bot setup does not trigger a second failing refresh from its catch handler.
 {
  const context=await browser.newContext();
  try{
   await context.addCookies([{name:fixture.name,value:fixture.value,url:base,httpOnly:true,sameSite:'Lax'}]);
   await context.addInitScript(()=>localStorage.setItem('kontor-language','en'));
   const page=await context.newPage(),errors=[];let bootstrapCalls=0,setupCalls=0;
   page.on('pageerror',error=>errors.push(error.message));
   page.on('request',request=>{if(new URL(request.url()).pathname==='/api/bootstrap')bootstrapCalls++;});
   await page.clock.install();
   const packageInvite='https://discord.com/oauth2/authorize?client_id=111111111111111111';
   await page.route('**/api/discord/prepare',route=>{setupCalls++;return route.fulfill(setupCalls===1?{status:503,headers:{'Retry-After':'20'},json:{code:'DISCORD_RATE_LIMITED',error:'Discord begrenzt gerade die Berechtigungsprüfungen. Wir versuchen es nach der Wartezeit erneut.'}}:{json:{inviteUrl:packageInvite}});});
   await page.goto(`${base}/#settings`);await page.locator('details:has(#bot-prepare-form) summary').click();await page.waitForSelector('#bot-prepare-form');
   await page.locator('#bot-prepare-form input[name="token"]').fill('fixture-token-not-a-real-secret');
   await page.locator('#bot-prepare-form button').click();
   await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('rate-limiting'));
   assert.match(await page.locator('#toast').textContent(),/action was not performed/);
   await page.clock.runFor(16000);
   assert.equal(bootstrapCalls,1);assert.equal(setupCalls,1);assert.deepEqual(errors,[]);
   assert.equal(await page.locator('#bot-prepare-form button').isEnabled(),true);
   await page.locator('#bot-prepare-form button').click();assert.equal(setupCalls,1,'Known cooldown must also block manual requests');
   assert.match(await page.locator('#toast').textContent(),/action was not performed/);
   await page.clock.runFor(5000);
   await page.locator('#bot-prepare-form button').click();await page.waitForSelector('#package-bot-invite:not(.hidden)');
   assert.equal(await page.locator('#package-bot-invite').getAttribute('href'),packageInvite);assert.equal(bootstrapCalls,1);assert.equal(setupCalls,2);assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
 // A low budget slows polls while a deliberate action stays usable. Spending the
 // last request must report mutation success, not turn its follow-up refresh into failure.
 {
  const context=await browser.newContext();
  try{
   await context.addCookies([{name:fixture.name,value:fixture.value,url:base,httpOnly:true,sameSite:'Lax'}]);
   await context.addInitScript(()=>localStorage.setItem('kontor-language','en'));
   const page=await context.newPage(),errors=[];let polls=0,mutations=0,initial;
   page.on('pageerror',error=>errors.push(error.message));
   await page.clock.install();
   await page.route('**/api/bootstrap',async route=>{
    const response=await route.fetch();initial=await response.json();
    initial.state.discord={...initial.state.discord,configured:true,live:true,state:'verbunden'};
    await route.fulfill({json:initial,headers:{'X-Kontor-Poll-After':'285'}});
   });
   await page.route('**/api/bootstrap?catalog=0',route=>{polls++;return route.fulfill({json:initial,headers:{'X-Kontor-Poll-After':'60'}});});
   await page.route('**/api/discord/test',route=>{mutations++;return route.fulfill({status:201,json:{id:999},headers:{'X-Kontor-Poll-After':'285','X-Kontor-Check-After':'285'}});});
   await page.goto(`${base}/#settings`);await page.waitForSelector('#shell:not(.hidden)');
   await page.clock.runFor(61000);assert.equal(polls,0,'Polls must honor the budget from successful responses');
   await page.locator('[data-action="test-order"]').click();
   await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Test order saved'));
   assert.equal(mutations,1);assert.equal(polls,0,'A successful write must not immediately consume another membership check');
   assert.equal(await page.locator('[data-action="test-order"]').isDisabled(),true,'Keep the submitted test action disabled until refreshed');
   await page.clock.runFor(284000);assert.equal(polls,0);
   const recovered=page.waitForResponse(r=>r.url().endsWith('/api/bootstrap?catalog=0'));
   await page.clock.runFor(2000);await recovered;
   assert.equal(polls,1);assert.equal(mutations,1,'Mutations must never be replayed automatically');
   assert.deepEqual(errors,[]);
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
