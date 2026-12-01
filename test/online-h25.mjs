import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';
import fs from 'node:fs';

const URL = 'https://acmagnus.github.io/neon-harbor/?h25=' + Date.now();
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: 'new',
  args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});

const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = [], failed = [];
page.on('pageerror', e => errors.push(e.message));
page.on('requestfailed', r => failed.push(r.url() + ' ' + (r.failure()?.errorText || '')));
const resp = await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 400));
const desktop = await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(true);
  N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; });
  N.signals.setClock(0);
  N.teleport(84, -94.7, false); N.look(Math.PI / 2, .02, 6); N.step(1.2);
  const m = N.scene.getObjectByName('traffic-signal-lenses');
  const info = N.renderer.info;
  return {
    h25: window.__H25,
    heads: N.signals.heads, lenses: N.signals.lenses,
    lensCount: m ? m.count : null,
    state: N.signals.stateAt(4, 2),
    calls: info.render.calls, triangles: info.render.triangles,
    camera: { x: +N.camera.position.x.toFixed(2), y: +N.camera.position.y.toFixed(2), z: +N.camera.position.z.toFixed(2) }
  };
});
await page.screenshot({ path: 'shots/online-h25-desktop-red.png' });
assert.equal(resp.status(), 200);
assert.equal(desktop.h25.cycle, 36);
assert.equal(desktop.heads, 50);
assert.equal(desktop.lenses, 150);
assert.equal(desktop.lensCount, 150);
assert.equal(desktop.state.x, 'red');
assert.equal(desktop.state.z, 'green');
assert.ok(desktop.triangles < 200000, 'desktop triangles sanity: ' + desktop.triangles);

const green = await page.evaluate(() => {
  const N = window.__NH;
  N.signals.setClock(18);
  N.step(1.2);
  return { state: N.signals.stateAt(4, 2), clock: N.signals.clock };
});
await page.screenshot({ path: 'shots/online-h25-desktop-green.png' });
assert.equal(green.state.x, 'green');
assert.equal(green.state.z, 'red');

const mobile = await browser.newPage();
await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const mErrors = [], mFailed = [];
mobile.on('pageerror', e => mErrors.push(e.message));
mobile.on('requestfailed', r => mFailed.push(r.url() + ' ' + (r.failure()?.errorText || '')));
const mResp = await mobile.goto(URL, { waitUntil: 'load', timeout: 120000 });
await mobile.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await mobile.click('#startBtn');
await new Promise(r => setTimeout(r, 400));
const m = await mobile.evaluate(() => {
  const N = window.__NH;
  N.autoStep(true);
  N.teleport(0, 24, false); N.look(0, .34, 8.8); N.step(1);
  const info = N.renderer.info;
  return {
    h25: window.__H25, heads: N.signals.heads, lenses: N.signals.lenses,
    calls: info.render.calls, triangles: info.render.triangles,
    peds: N.peds.length, traffic: N.traffic.length,
    state: N.signals.stateAt(3, 3)
  };
});
await mobile.screenshot({ path: 'shots/online-h25-mobile.png' });
assert.equal(mResp.status(), 200);
assert.equal(m.heads, 18);
assert.equal(m.lenses, 54);
assert.equal(m.peds, 20);
assert.equal(m.traffic, 9);
assert.ok(m.triangles <= 71000, 'mobile triangles: ' + m.triangles);
assert.ok(m.calls <= 124, 'mobile calls sanity: ' + m.calls);

assert.deepEqual(errors, []);
assert.deepEqual(mErrors, []);
for (const f of ['shots/online-h25-desktop-red.png','shots/online-h25-desktop-green.png','shots/online-h25-mobile.png']) {
  assert.ok(fs.statSync(f).size > 20000, 'screenshot too small ' + f);
}
console.log(JSON.stringify({ desktop, green, mobile: m, errors, failed, mErrors, mFailed }, null, 2));
console.log('online h25 ok');
await browser.close();
