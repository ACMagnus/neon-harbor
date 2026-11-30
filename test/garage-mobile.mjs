import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: 'new',
  args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 300));

await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(true);
  N.teleport(-11.5, 23.4, false);
  N.step(.2);
});
const near = await page.evaluate(() => {
  const g = document.getElementById('touchGarage');
  return { text: g.textContent.replace(/\s+/g, ''), display: getComputedStyle(g).display, cls: g.className };
});
assert.match(near.text, /车库/);
assert.equal(near.display, 'flex');
assert.match(near.cls, /near/);
await page.click('#touchGarage');
await page.evaluate(() => window.__NH.step(.05));
const panel = await page.evaluate(() => {
  const g = document.getElementById('garage');
  const r = g.querySelector('.garage-card').getBoundingClientRect();
  return { open: window.__NH.garageOpen, hidden: g.hidden, rect: [r.x, r.y, r.width, r.height].map(v => Math.round(v)), vw: innerWidth, vh: innerHeight };
});
assert.equal(panel.open, true);
assert.equal(panel.hidden, false);
assert.ok(panel.rect[0] >= 0 && panel.rect[1] >= 0 && panel.rect[2] <= panel.vw && panel.rect[3] <= panel.vh, 'garage card overflows viewport');
await page.screenshot({ path: 'shots/garage-panel-mobile.png' });

await page.click('[data-car="sports"]');
await page.evaluate(() => window.__NH.step(.2));
const car = await page.evaluate(() => {
  const N = window.__NH;
  return {
    type: N.player.inCar && N.player.inCar.type,
    vhp: document.getElementById('vhp').hidden,
    vname: document.getElementById('vname').textContent,
    mspeed: document.getElementById('mspeed').hidden,
    hornDisplay: getComputedStyle(document.getElementById('touchHorn')).display,
    wanted: N.wanted
  };
});
assert.equal(car.type, 'sports');
assert.equal(car.vhp, false);
assert.match(car.vname, /^跑车 · 85/);
assert.equal(car.mspeed, false);
assert.equal(car.hornDisplay, 'flex');
assert.equal(car.wanted, 0);
await page.click('#touchHorn');
await page.evaluate(() => window.__NH.step(.04));
const horn = await page.evaluate(() => ({ count: window.__NH.hornCount, hidden: document.getElementById('horn').hidden }));
assert.equal(horn.count, 1);
assert.equal(horn.hidden, false);
await page.screenshot({ path: 'shots/garage-car-mobile.png' });

console.log(JSON.stringify({ near, panel, car, horn, errors: errs }, null, 2));
assert.deepEqual(errs, []);
await browser.close();
