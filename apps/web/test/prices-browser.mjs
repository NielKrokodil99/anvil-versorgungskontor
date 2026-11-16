import assert from 'node:assert/strict';
import {once} from 'node:events';
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {createApplication} from '../lib/server/application.mjs';
import {createHttpServer} from '../server/http.mjs';
import data from '../ui/prices/data.json' with {type:'json'};

// Exercise the normal anonymous bootstrap and actual static-file allowlist without a database.
const unavailable=()=>{throw Error('Price browsing must not access private services');};
const handler=createApplication({env:{},store:{read:unavailable,initialize:unavailable},getAuth:unavailable});
const env={BETTER_AUTH_URL:'http://127.0.0.1'};
const preview=createHttpServer({handler},env);
preview.listen(0,'127.0.0.1');await once(preview,'listening');
const base=`http://127.0.0.1:${preview.address().port}`;env.BETTER_AUTH_URL=base;
const executablePath=process.env.CHROME_BIN||['C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome'].find(existsSync);
let browser;
try {
 browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
 const output=new URL('../test-output/',import.meta.url);mkdirSync(output,{recursive:true});
 const axe=readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'),'utf8');
 const audit=async page=>{
  await page.addScriptTag({content:axe});
  const result=await page.evaluate(async()=>window.axe.run('.price-page',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
  assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);
 };
 for(const width of [390,1440])for(const language of ['de','en']){
  const context=await browser.newContext({viewport:{width,height:1000}});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+'/#prices');await page.waitForSelector('.price-card');
  await page.locator(`[data-language="${language}"]`).click();
  assert.equal(await page.locator('.price-card').count(),248);
  assert.equal(await page.locator('.price-name').count(),248);
  assert.equal(await page.locator('.price-card:has(img)').count(),184);
  assert.equal(await page.locator('nav [data-page="prices"]').textContent(),language==='en'?'◉Price book':'◉Preiskontor');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await audit(page);
  await page.screenshot({path:fileURLToPath(new URL(`prices-${width}-${language}.png`,output)),fullPage:false});
  await page.locator('[data-price-search]').fill('Long Bow');
  assert.equal(await page.locator('.price-card').count(),data.items.filter(i=>i.name.includes('Long Bow')).length);
  await page.locator('[data-price-reset]').click();
  await page.locator('[data-price-category]').selectOption(data.items[0].category);
  assert.equal(await page.locator('.price-card').count(),data.items.filter(i=>i.category===data.items[0].category).length);
  await page.locator('[data-price-reset]').click();
  const first=data.items.find(i=>i.price!==null&&i.price>0);
  await page.locator(`[data-price-star="${first.id}"]`).click();
  await page.locator('[data-price-favorites]').click();assert.equal(await page.locator('.price-card').count(),1);
  await page.reload();await page.waitForSelector('.price-card');
  assert.equal(await page.locator(`[data-price-star="${first.id}"]`).getAttribute('aria-pressed'),'true');
  await page.locator(`[data-price-item="${first.id}"]`).click();
  await page.locator('[data-price-quantity]').fill('12');
  assert.equal(await page.locator('[data-price-total]').textContent(),new Intl.NumberFormat(language==='en'?'en-GB':'de-DE').format(first.price*12)+(language==='en'?' silver':' Silber'));
  for(const invalid of ['0','1.5','1000001','']){
   await page.locator('[data-price-quantity]').fill(invalid);assert.equal(await page.locator('[data-price-total]').textContent(),'—');
  }
  await page.locator('[data-price-quantity]').fill('1000000');assert.equal(await page.locator('[data-price-quantity]').getAttribute('aria-invalid'),'false');
  await audit(page);
  await page.keyboard.press('Escape');assert.equal(await page.locator('#price-detail').evaluate(el=>el.open),false);
  const missing=data.items.find(i=>i.price===null);
  await page.locator(`[data-price-item="${missing.id}"]`).click();assert.equal(await page.locator('[data-price-quantity]').count(),0);
  await page.locator('[data-price-close]').click();
  await page.locator('[data-price-sort]').selectOption('price-desc');
  const sorted=await page.locator('[data-price-item]').evaluateAll(elements=>elements.map(el=>el.dataset.priceItem));
  const values=sorted.map(id=>data.items.find(i=>i.id===id).price);
  assert.equal(values.at(-1),null);assert.equal(values[0],Math.max(...data.items.map(i=>i.price??0)));
  await page.locator('[data-price-model]').click();assert.equal(await page.locator('#price-detail dt').count(),7);
  await page.locator('[data-price-close]').click();
  await page.locator('nav [data-page="catalog"]').click();await page.locator('nav [data-page="prices"]').click();
  assert.equal(await page.locator('[data-price-sort]').inputValue(),'price-desc');
  assert.deepEqual(errors,[]);await context.close();
 }
 for(const image of new Set(data.items.flatMap(item=>item.images.map(image=>image.src)))){
  const response=await fetch(base+image);assert.equal(response.status,200,image);assert.equal(response.headers.get('content-type'),'image/png');
 }
 const download=await fetch(base+'/prices.xlsx');assert.equal(download.status,200);assert.match(download.headers.get('content-type'),/spreadsheetml/);
 assert.ok(Buffer.from(await download.arrayBuffer()).equals(readFileSync(new URL('../resources/prices/prices.xlsx',import.meta.url))));
 assert.equal((await fetch(base+'/ui/prices/data.json')).status,404);
 console.log('Price browser checks passed: DE/EN, desktop/mobile, all names/icons, filters, favorites, calculator, navigation, accessibility and Excel download.');
} finally {await browser?.close();preview.closeAllConnections();await new Promise(resolve=>preview.close(resolve));}
