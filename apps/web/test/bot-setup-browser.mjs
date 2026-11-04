import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {botInviteUrl} from '../bot/setup.mjs';

export async function checkBotSetup(browser,base,audit){
 const fixture=JSON.parse(readFileSync(new URL('../test-output/session.json',import.meta.url),'utf8'));
 for(const width of [320,1440])for(const language of ['de','en']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  try{
   await context.addCookies([{name:fixture.name,value:fixture.value,url:base,httpOnly:true,sameSite:'Lax'}]);
   await context.addInitScript(value=>localStorage.setItem('kontor-language',value),language);
   const payload=await(await context.request.get(`${base}/api/bootstrap`)).json();
   payload.state.settings.channelId='171717171717171717';payload.state.settings.channelManaged=true;
   payload.state.discord={state:'nicht eingerichtet',configured:false,inviteUrl:null,live:false};
   const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.clock.install();
   await page.route('**/api/bootstrap*',route=>route.fulfill({json:payload}));
   await page.goto(`${base}/#settings`);await page.waitForSelector('#configured-channel');
   assert.equal(await page.locator('#configured-channel').textContent(),'171717171717171717');
   assert.equal(await page.locator('input[name="guildId"],input[name="channelId"]').count(),0);
   assert.equal(await page.locator('#bot-prepare-form').isVisible(),false);
   assert.equal(await page.locator('#bot-invite').isVisible(),false);
   const invite=botInviteUrl('111111111111111111',payload.state.settings.guildId);
   payload.state.discord={state:'Fehler',configured:true,applicationId:'111111111111111111',inviteUrl:invite,live:true,error:'Missing channel access'};
   await page.clock.runFor(61001);await page.waitForSelector('#bot-invite:not(.hidden)');
   assert.equal(await page.locator('#bot-invite').getAttribute('href'),invite);
   assert.equal(await page.locator('#bot-validation').textContent(),language==='en'?'Bot token verified.':'Bot-Token geprüft.');
   assert.equal(await page.locator('[data-action="test-order"]').isDisabled(),true);
   await audit(page,`bot-environment-${width}-${language}`);
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
 console.log('Bot setup: read-only environment configuration, no duplicate token entry, invite appears before channel access, DE/EN/mobile passed.');
}
