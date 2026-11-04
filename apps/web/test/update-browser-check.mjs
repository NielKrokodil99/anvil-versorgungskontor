import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import release from '../lib/release.json' with { type: 'json' };

export async function checkVersionLayout(browser, base, audit) {
  for (const width of [1440, 768, 390, 320]) {
    for (const language of ['de', 'en']) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      let offline = false;
      await page.route('**/api/version', route => route.fulfill(offline ? { status: 503, body: '' } : { json: release }));
      try {
        await page.goto(base);
        await page.waitForSelector('#shell:not(.hidden)');
        await page.locator(`[data-language="${language}"]`).click();
        const button = page.locator('#app-version');
        await button.scrollIntoViewIfNeeded();
        const geometry = () => page.evaluate(() => {
          const box = document.querySelector('#app-version').getBoundingClientRect();
          return { x: box.x, y: box.y + scrollY, width: box.width, height: box.height, pageHeight: document.documentElement.scrollHeight };
        });
        const before = await geometry();
        await button.click();
        await page.waitForFunction(() => document.querySelector('.update-check-status')?.textContent);
        assert.deepEqual(await geometry(), before, `Version check must not move the button (${width}/${language})`);
        assert.equal(await page.locator('.update-check-status').isVisible(), true, 'Check feedback must remain visible on mobile');
        await audit(page, `version-check-${width}-${language}`, width === 320 ? page : undefined);
        offline = true;
        await button.click();
        await page.waitForFunction(() => /Unable|nicht möglich/.test(document.querySelector('.update-check-status')?.textContent));
        assert.deepEqual(await geometry(), before, `Failed check must not move the button (${width}/${language})`);
        const box = await page.locator('.update-check-status').boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width, 'Feedback must fit the viewport');
      } finally { await context.close(); }
    }
  }
}

export async function checkUpdates(browser, base, audit) {
  const context = await browser.newContext({ viewport: { width: 320, height: 900 } });
  const fixture = JSON.parse(readFileSync(new URL('../test-output/session.json', import.meta.url), 'utf8'));
  await context.addCookies([{ name: fixture.name, value: fixture.value, url: base, httpOnly: true, sameSite: 'Lax' }]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let next = release;
  await page.route('**/api/version', route => route.fulfill({ json: next }));
  try {
    await page.goto(base);
    await page.waitForSelector('#shell:not(.hidden)');
    const button = page.locator('#app-version'), notice = page.locator('#update-notice');
    await button.click();
    await page.waitForFunction(() => document.querySelector('.update-check-status')?.textContent);
    assert.equal(await button.textContent(), `v${release.version}`);
    assert.equal(await notice.isVisible(), false);
    for (const language of ['de', 'en']) {
      await page.locator(`[data-language="${language}"]`).click();
      next = { version: release.version, buildId: '11111111111111111111' };
      await button.click();
      await notice.waitFor({ state: 'visible' });
      assert.equal(await button.evaluate(el => el === document.activeElement), true, 'Showing the notice must not steal focus');
      await audit(page, `update-notice-320-${language}`, page);
      await page.locator('#update-later').click();
      assert.equal(await notice.isVisible(), false);
    }
    // Check that reloading leaves browser storage and location state alone.
    await page.evaluate(() => {
      localStorage.setItem('anvil-kontor-planner-v1', JSON.stringify({list:[{t:'i',id:'KnifeFlint',q:3,lvl:0}],choice:{},raw:[],done:[],doneSteps:[],example:false,opts:{round:true,crates:false,view:'graph',allBuild:''}}));
      const form = document.createElement('form');
      form.id = 'update-test-form'; form.innerHTML = '<label>Draft<input name="draft" value="saved"></label>';
      document.querySelector('#main').append(form);
    });
    await page.locator('[name="draft"]').fill('unsaved changes');
    await button.click(); await notice.waitFor({ state: 'visible' });
    page.once('dialog', dialog => dialog.dismiss());
    await page.locator('#update-reload').click();
    assert.equal(await page.locator('[name="draft"]').inputValue(), 'unsaved changes');
    assert.equal(new URL(page.url()).searchParams.has('_kontor_update'), false);
    // Simulate the new document now serving the same release as its assets.
    const target = next.buildId; next = release;
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#update-reload').click();
    await page.waitForURL(url => url.searchParams.get('_kontor_update') === target);
    await page.waitForSelector('#shell:not(.hidden)');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('anvil-kontor-planner-v1')).list[0].q), 3);
    assert.equal((await context.request.get(`${base}/api/state`)).status(), 200, 'Reload preserves the signed-in session');
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.equal(await page.locator('script[src*="/app.js?v="]').count(), 1);
    assert.equal(await page.locator('link[href*="/style.css?v="]').count(), 1);
    next = { version: '<invalid>', buildId: 'invalid' };
    await button.click();
    await page.waitForFunction(() => document.querySelector('.update-check-status')?.textContent.includes('Unable'));
    assert.equal(await notice.isVisible(), false, 'Malformed metadata must not trigger a reload prompt');
    assert.deepEqual(errors, []);
    console.log('Update checks: version display, same-version build changes, dismiss, dirty-form confirmation, saved data and language preservation passed.');
  } finally { await context.close(); }
}
