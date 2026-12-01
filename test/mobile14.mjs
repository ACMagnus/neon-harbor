import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: 'new',
  args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 500));
const stats = await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(false); N.teleport(0, 24, false); N.step(.2);
  let facades = 0; N.scene.traverse(o => { if (o.name === 'facade-details') facades++; });
  return { h14: window.__H14, facades, mobile: document.body.classList.contains('mobile') };
});
assert.ok(stats.h14 && stats.h14.balconies > 0, 'mobile facade details missing');
assert.equal(stats.facades, 1, 'mobile facade mesh missing');
assert.ok(stats.mobile, 'mobile layout not active');
assert.equal(errs.length, 0, 'page errors: ' + errs.join(' | '));
await page.screenshot({ path: 'shots/h14-mobile-390.png' });
console.log(JSON.stringify({ stats, errors: errs }, null, 2));
console.log('ok');
await browser.close();
