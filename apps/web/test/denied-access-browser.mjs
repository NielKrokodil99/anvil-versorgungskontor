import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export async function checkDeniedAccess(browser, base, audit) {
  const fixture = JSON.parse(readFileSync(new URL('../test-output/denied-session.json', import.meta.url), 'utf8'));
  const errors = [];
  for (const width of [320, 1440]) {
    for (const language of ['de', 'en']) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      try {
        await context.addCookies([{ name: fixture.name, value: fixture.value, url: base, httpOnly: true, sameSite: 'Lax' }]);
        await context.addInitScript(value => localStorage.setItem('kontor-language', value), language);
        assert.deepEqual(await (await context.request.get(`${base}/api/session`)).json(), { authenticated: true, admin: false, requester: false, canClaim: false });
        assert.equal((await context.request.get(`${base}/api/state`)).status(), 403, 'Real denied session cannot read management data');
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(base);
        await page.waitForSelector('#modal[open] #access-denied-message');
        assert.equal(await page.locator('#modal-title').textContent(), language === 'en' ? 'Discord access not approved' : 'Discord-Zugriff nicht freigegeben');
        assert.match(await page.locator('#access-denied-message').textContent(), language === 'en' ? /approved clan role/ : /freigegebene Clanrolle/);
        assert.equal(await page.locator('#modal [data-action="logout"]').textContent(), language === 'en' ? 'Sign out' : 'Abmelden');
        assert.equal(await page.locator('#modal .primary[data-action="close"]').textContent(), language === 'en' ? 'Continue as visitor' : 'Als Besucher fortfahren');
        assert.equal(await page.locator('nav [data-page="settings"]').isVisible(), false);
        assert.equal(await page.locator('#modal').evaluate(el => el.contains(document.activeElement)), true, 'Dialog receives keyboard focus');
        await audit(page, `denied-access-${width}-${language}`, page);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#modal').evaluate(el => el.open), false);
        assert.equal(await page.locator('#main [data-action="logout"]').evaluate(el => el === document.activeElement), true, 'Closing returns focus to the visitor controls');
        await page.locator('nav [data-page="catalog"]').click();
        await page.waitForSelector('.item-card');
        assert.equal(await page.locator('#modal').evaluate(el => el.open), false, 'Browsing does not reopen the denial dialog');
        await page.goto(base);
        await page.waitForSelector('#modal[open] #access-denied-message');
        await page.locator('#modal .primary[data-action="close"]').click();
        assert.equal(await page.locator('#modal').evaluate(el => el.open), false);
        if (width === 1440 && language === 'en') {
          await page.reload();
          await page.waitForSelector('#modal[open] #access-denied-message');
          await page.locator('#modal [data-action="logout"]').click();
          await page.waitForSelector('#main [data-action="login"]');
          assert.equal(await page.locator('#modal').evaluate(el => el.open), false);
          assert.equal((await context.request.get(`${base}/api/state`)).status(), 401, 'Dialog sign-out invalidates the denied session');
        }
      } finally { await context.close(); }
    }
  }
  assert.deepEqual(errors, []);
  console.log('Denied Discord access: real session/role checks, localized dialog, keyboard dismissal, visitor browsing and sign-out passed.');
}
