import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

export async function checkForumTickets(browser,base,audit){
 const admin=JSON.parse(readFileSync(new URL('../test-output/session.json',import.meta.url),'utf8'));
 const partner=JSON.parse(readFileSync(new URL('../test-output/requester-sessions.json',import.meta.url),'utf8')).partner;
 let linkedId,pendingId;
 for(const width of [320,1440])for(const language of ['de','en'])for(const [role,fixture] of [['admin',admin],['partner',partner]]){
  const context=await browser.newContext({viewport:{width,height:900}});
  try{
   await context.addCookies([{name:fixture.name,value:fixture.value,url:base,httpOnly:true,sameSite:'Lax'}]);
   await context.addInitScript(value=>localStorage.setItem('kontor-language',value),language);
   const data=await(await context.request.get(`${base}/api/${role==='admin'?'state':'requests'}`)).json();
   const order=data.orders.find(o=>o.market==='QA Forum linked ticket');assert.ok(order);linkedId=order.id;
   const page=await context.newPage();await page.goto(base);await page.waitForSelector(`#main [data-order="${order.id}"]`);
   await page.locator(`#main [data-order="${order.id}"]`).click();await page.waitForSelector('#material-plan h3');
   assert.equal(await page.locator('#modal .detail-lines img.item-thumb').count(),order.lines.length,'Forum details retain the 0.5.0 item images');
   await page.waitForFunction(()=>[...document.querySelectorAll('#modal .detail-lines img.item-thumb')].every(img=>img.complete&&img.naturalWidth>0));
   const link=page.locator('#modal a[href^="https://discord.com/channels/"]');
   assert.equal(await link.getAttribute('href'),'https://discord.com/channels/222222222222222222/181818181818181818');
   assert.equal(await link.textContent(),language==='en'?'Open Discord ticket ↗':'Discord-Ticket öffnen ↗');
   assert.equal(await page.locator('#modal [data-transition="help_clear"]').count(),role==='admin'?1:0);
   assert.equal(await page.locator('#modal script').count(),0);
   assert.match(await page.locator('#modal').textContent(),/Need a cart <script>fixture<\/script>/);
   assert.equal(await page.locator('#modal .support-note').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,'Long help text wraps within the dialog');
   await audit(page,`forum-ticket-${role}-${width}-${language}`,page);
   await page.keyboard.press('Escape');
   if(role==='admin'){
    pendingId=data.orders.find(o=>o.market==='QA Forum unconfirmed ticket').id;
    await page.locator('nav [data-page="settings"]').click();
    const copy=await page.locator('#settings-form').evaluate(form=>form.parentElement.textContent);
    for(const name of ['Noch nicht erledigt','Erledigt','Brauche Hilfe','In Bearbeitung','Storniert'])assert.ok(copy.includes(name),'Configured tag names stay German in both interface languages');
   }
  }finally{await context.close();}
 }
 const context=await browser.newContext();
 try{
  await context.addCookies([{name:admin.name,value:admin.value,url:base,httpOnly:true,sameSite:'Lax'}]);
  const page=await context.newPage();await page.goto(base);
  await page.locator(`#main [data-order="${linkedId}"]`).click();await page.locator('#modal [data-transition="help_clear"]').click();
  await page.waitForFunction(()=>!document.querySelector('#modal [data-transition="help_clear"]'));
  assert.equal((await(await context.request.get(`${base}/api/state`)).json()).orders.find(o=>o.id===linkedId).support.active,false);
  await page.keyboard.press('Escape');await page.locator(`#main [data-order="${pendingId}"]`).click();
  page.once('dialog',dialog=>dialog.dismiss());await page.locator('[data-action="retry-ticket"]').click();
  assert.equal((await(await context.request.get(`${base}/api/state`)).json()).orders.find(o=>o.id===pendingId).forum_ticket.attempted,true);
  page.once('dialog',dialog=>dialog.accept());await page.locator('[data-action="retry-ticket"]').click();
  await page.waitForFunction(()=>!document.querySelector('[data-action="retry-ticket"]'));
  assert.equal((await(await context.request.get(`${base}/api/state`)).json()).orders.find(o=>o.id===pendingId).forum_ticket.attempted,false);
 }finally{await context.close();}
 console.log('Forum portal: scoped links/support, escaped reason, fixed German tag configuration, admin resolution and guarded recovery passed.');
}
