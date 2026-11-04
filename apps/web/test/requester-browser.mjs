import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

export async function checkRequesters(browser,base,audit){
 const sessions=JSON.parse(readFileSync(new URL('../test-output/requester-sessions.json',import.meta.url),'utf8'));
 for(const width of [320,1440])for(const language of ['de','en'])for(const role of ['member','partner']){
  const fixture=sessions[role],errors=[];
  const context=await browser.newContext({viewport:{width,height:900}});
  try{
   await context.addCookies([{name:fixture.name,value:fixture.value,url:base,httpOnly:true,sameSite:'Lax'}]);
   await context.addInitScript(value=>localStorage.setItem('kontor-language',value),language);
   const session=await(await context.request.get(`${base}/api/session`)).json();
   assert.deepEqual(session,{authenticated:true,admin:false,requester:true,canClaim:role==='member'});
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base);await page.waitForSelector('[data-action="new-order"]');
   assert.equal(await page.locator('#main h1').textContent(),language==='en'?'My requests':'Meine Anfragen');
   assert.equal(await page.locator('#modal').evaluate(el=>el.open),false,'Approved requesters get no denial popup');
   assert.equal(await page.locator('nav [data-page="clans"]').isVisible(),false);
   assert.equal(await page.locator('nav [data-page="settings"]').isVisible(),false);
   assert.equal(await page.locator('a[href="/api/export"]').count(),0);
   await page.locator('[data-action="new-order"]').first().click();
   await page.waitForSelector('#order-form');
   assert.equal(await page.locator('[name="buyer_name"]').count(),0,'Identity is not editable');
   assert.deepEqual(await page.locator('[name="clan_id"] option').evaluateAll(options=>options.map(o=>Number(o.value))),[fixture.clanId]);
   await page.locator('#order-form [name="market"]').fill(`Browser request ${role} ${width} ${language}`);
   await page.locator('#order-form [name="item"]').selectOption('Barrel');
   await page.locator('#order-form [name="quantity"]').fill('3');
   await audit(page,`request-form-${role}-${width}-${language}`,page);
   const responsePromise=page.waitForResponse(r=>r.url()===`${base}/api/requests`&&r.request().method()==='POST');
   await page.locator('#order-form [type="submit"]').click();
   const response=await responsePromise;assert.equal(response.status(),201);
   const order=await response.json();
   await page.waitForSelector(`#main [data-order="${order.id}"]`);
   await audit(page,`request-list-${role}-${width}-${language}`,page);
   const own=await(await context.request.get(`${base}/api/requests`)).json();
   assert.ok(own.orders.every(o=>o.clan_id===fixture.clanId));
   assert.equal((await context.request.get(`${base}/api/state`)).status(),403);
   await page.locator(`#main [data-order="${order.id}"]`).focus();
   await page.keyboard.press('Enter');
   await page.waitForSelector('#material-plan h3');
   assert.equal(await page.locator('#modal [data-transition]').count(),0,'Requester cannot manage or claim from the website');
   await audit(page,`request-detail-${role}-${width}-${language}`,page);
   await page.keyboard.press('Escape');
   assert.equal(await page.locator(`#main [data-order="${order.id}"]`).evaluate(el=>el===document.activeElement),true);
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
 console.log('Member/clan requesters: real sessions, own requests, server-owned identity, scoped clans, read-only details and mobile DE/EN forms passed.');
}
