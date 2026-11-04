import { checkUpdates, checkVersionLayout } from './update-browser-check.mjs';
import { checkForumTickets } from './forum-browser.mjs';
import { checkStartup } from './startup-browser.mjs';
import { checkBotSetup } from './bot-setup-browser.mjs';
import { checkRequesters } from './requester-browser.mjs';
import { checkDeniedAccess } from './denied-access-browser.mjs';
import { checkModelViewer } from './model-viewer-browser.mjs';
import { checkMap } from './map-browser.mjs';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
const base = process.env.TEST_SITE_URL || 'http://127.0.0.1:5173';
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname), 'Use a disposable loopback preview, never a hosted site.');
const executablePath = process.env.CHROME_BIN || [
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  '/opt/google/chrome/chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  `${process.env.PROGRAMFILES}/Google/Chrome/Application/chrome.exe`,
].find(path => existsSync(path));
assert.ok(executablePath, 'Install Chrome/Chromium or set CHROME_BIN.');
const out = new URL('../test-output/', import.meta.url);
mkdirSync(out, { recursive: true });
// Software WebGL keeps the 3D viewer checks working on GPU-less CI runners and makes canvas screenshots deterministic.
const browser = await chromium.launch({ executablePath, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const report = { browser: browser.version(), checks: [], errors: [] };
const failures = [];

async function audit(target, name, screenshotPage) {
  await target.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const results = await target.evaluate(async () => {
    const { violations, incomplete } = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    });
    const summarize = entries => entries.map(({ id, impact, nodes }) => ({ id, impact, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) }));
    return {
      violations: summarize(violations), incomplete: summarize(incomplete),
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
    };
  });
  report.checks.push({ name, ...results });
  writeFileSync(new URL('browser-report.json', out), JSON.stringify(report, null, 2));
  if (results.violations.length || results.overflow) failures.push({ name, ...results });
  if (screenshotPage) await screenshotPage.screenshot({ path: new URL(`${name}.png`, out).pathname, fullPage: true });
  console.log(`${name}: ${results.violations.length} axe violations; overflow=${results.overflow}`);
}

try {
  for (const width of [320, 390, 768, 1440]) {
    for (const language of ['de', 'en']) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.on('pageerror', error => report.errors.push(error.message));
      await page.goto(base);
      await page.waitForSelector('#shell:not(.hidden)');
      assert.equal(await page.locator('#modal').evaluate(el => el.open), false, 'Anonymous visitors do not see a denial dialog');
      await page.keyboard.press('Tab');
      assert.equal(await page.locator('.skip-link').evaluate(el => el === document.activeElement), true, 'Skip link is first in keyboard order');
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('#main').evaluate(el => el === document.activeElement), true, 'Skip link reaches main content');
      await page.locator(`[data-language="${language}"]`).click();
      await audit(page, `visitor-${width}-${language}`, page);
      await page.locator('nav [data-page="catalog"]').click();
      await page.waitForSelector('.item-card');
      await audit(page, `catalog-${width}-${language}`, page);
      const item = page.locator('.item-card').first();
      await item.focus();
      await page.keyboard.press('Enter');
      await page.waitForSelector('dialog[open]');
      await audit(page, `dialog-${width}-${language}`, page);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('dialog').evaluate(el => el.open), false);
      assert.equal(await item.evaluate(el => el === document.activeElement), true, 'Dialog restores focus');
      await page.locator('nav [data-page="planner"]').click();
      const frame = await (await page.waitForSelector('#planner-frame')).contentFrame();
      await frame.waitForSelector('#entries .entry');
      await audit(page, `planner-host-${width}-${language}`, page);
      await audit(frame, `planner-${width}-${language}`);
      await frame.locator('#tabGraph').focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(await frame.locator('#tabAll').getAttribute('aria-selected'), 'true');
      await audit(frame, `planner-all-${width}-${language}`);
      await page.keyboard.press('End');
      assert.equal(await frame.locator('#tabList').getAttribute('aria-selected'), 'true');
      await audit(frame, `planner-list-${width}-${language}`);
      await page.keyboard.press('Home');
      assert.equal(await frame.locator('#tabGraph').getAttribute('aria-selected'), 'true');
      await context.close();
    }
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.on('pageerror', error => report.errors.push(error.message));
    const fixture = JSON.parse(readFileSync(new URL('session.json', out), 'utf8'));
    await context.addCookies([{ name: fixture.name, value: fixture.value, url: base, httpOnly: true, sameSite: 'Lax' }]);
    assert.equal((await context.request.get(`${base}/api/state`)).status(), 200, 'Local operator can initialize state');
    const seeded = await context.request.post(`${base}/api/orders`, { data: {
      clan_id: 1, buyer_name: 'Browser-Test', lines: [{ item: 'Barrel', quantity: 2 }], mode: 'pickup', market: 'Browser-Test',
    } });
    assert.equal(seeded.status(), 201);
    await page.goto(base);
    await page.waitForSelector('[data-action="new-order"]');
    assert.equal(await page.locator('#modal').evaluate(el => el.open), false, 'Allowed members do not see a denial dialog');
    for (const language of ['de', 'en']) {
      await page.locator(`[data-language="${language}"]`).click();
      for (const route of ['orders', 'clans', 'settings']) {
        await page.locator(`nav [data-page="${route}"]`).click();
        await audit(page, `admin-${route}-${width}-${language}`, page);
      }
      await page.locator('nav [data-page="orders"]').click();
      await page.locator('.order-row').first().focus();
      await page.keyboard.press('Enter');
      await page.waitForSelector('#material-plan h3');
      await audit(page, `order-detail-${width}-${language}`, page);
      await page.keyboard.press('Escape');
      await page.locator('[data-action="new-order"]').first().click();
      await audit(page, `order-form-${width}-${language}`, page);
      await page.keyboard.press('Escape');
    }
    await context.close();
  }
  await checkForumTickets(browser, base, audit);
  await checkBotSetup(browser, base, audit);
  await checkStartup(browser, base, audit);
  await checkVersionLayout(browser, base, audit);
  await checkUpdates(browser, base, audit);
  await checkDeniedAccess(browser, base, audit);
  await checkRequesters(browser, base, audit);
  await checkModelViewer(browser, base, audit);
  await checkMap(browser, base, audit);
  const authContext = await browser.newContext();
  const authPage = await authContext.newPage();
  await authContext.route('https://discord.com/**', route => route.fulfill({ contentType: 'text/plain', body: 'QA intercepted the Discord redirect.' }));
  await authPage.goto(base);
  await authPage.locator('.profile[data-action="login"]').click();
  await authPage.waitForURL('https://discord.com/**');
  assert.ok(new URL(authPage.url()).searchParams.get('scope').includes('guilds.members.read'));
  const fixture = JSON.parse(readFileSync(new URL('session.json', out), 'utf8'));
  await authContext.addCookies([{ name: fixture.name, value: fixture.value, url: base, httpOnly: true, sameSite: 'Lax' }]);
  await authPage.goto(base);
  await authPage.locator('.profile[data-action="logout"]').click();
  await authPage.waitForSelector('.profile[data-action="login"]');
  assert.equal((await authContext.request.get(`${base}/api/state`)).status(), 401, 'UI logout invalidates the server session');
  await authContext.close();
  assert.deepEqual(report.errors, [], 'Browser runtime errors');
  assert.equal(failures.length, 0, `${failures.length} accessibility/responsive failures; see test-output/browser-report.json`);
} finally {
  writeFileSync(new URL('browser-report.json', out), JSON.stringify(report, null, 2));
  await browser.close();
}
