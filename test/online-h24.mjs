import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';
import fs from 'node:fs';

const URL = 'https://acmagnus.github.io/neon-harbor/?h24=' + Date.now();
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: 'new',
  args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});

// Desktop online
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = [], failed = [];
page.on('pageerror', e => errors.push(e.message));
page.on('requestfailed', r => failed.push(r.url() + ' ' + (r.failure()?.errorText || '')));
const resp = await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 450));
const desktop = await page.evaluate(() => {
  const N = window.__NH; N.autoStep(false);
  const mesh = N.scene.getObjectByName('shop-street-dressing');
  const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; });
  N.teleport(-13.2, -38, false); N.look(Math.PI / 2, .12, 8.4); N.step(.4);
  const info = N.renderer.info;
  return {
    status: document.readyState,
    h22: window.__H22,
    dressing: mesh ? tri(mesh.geometry) : null,
    calls: info.render.calls,
    triangles: info.render.triangles,
    peds: N.peds.length,
    traffic: N.traffic.length,
    prompt: document.getElementById('prompt').textContent.trim(),
    favicon: document.querySelector('link[rel="icon"]')?.getAttribute('href') || null,
    errors: window.__NH.errors || []
  };
});
await page.screenshot({ path: 'shots/online-h24-desktop-barber.png' });
assert.equal(resp.status(), 200);
assert.equal(desktop.h22.drawCalls, 1);
assert.equal(desktop.h22.triangles, 720);
assert.equal(desktop.dressing, 720);
assert.equal(desktop.peds, 50);
assert.match(desktop.prompt, /BARBER/);
assert.equal(desktop.favicon, 'data:,');
assert.deepEqual(desktop.errors, []);

// Mobile online: tap the real 进入 button
const mobile = await browser.newPage();
await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const mErrors = [], mFailed = [];
mobile.on('pageerror', e => mErrors.push(e.message));
mobile.on('requestfailed', r => mFailed.push(r.url() + ' ' + (r.failure()?.errorText || '')));
const mResp = await mobile.goto(URL, { waitUntil: 'load', timeout: 120000 });
await mobile.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await mobile.click('#startBtn');
await new Promise(r => setTimeout(r, 380));
await mobile.evaluate(() => {
  const N = window.__NH; N.autoStep(false);
  N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; });
  N.teleport(-13.4, -38, false); N.look(Math.PI / 2, .24, 8.8); N.step(.45);
});
const before = await mobile.evaluate(() => {
  const N = window.__NH, b = document.getElementById('touchMarket'), r = b.getBoundingClientRect(), info = N.renderer.info;
  return {
    peds: N.peds.length, traffic: N.traffic.length,
    calls: info.render.calls, triangles: info.render.triangles,
    button: { display: getComputedStyle(b).display, label: b.querySelector('span').textContent, w: Math.round(r.width), h: Math.round(r.height) },
    prompt: document.getElementById('prompt').textContent.trim(),
    x: +N.player.pos.x.toFixed(2)
  };
});
await mobile.screenshot({ path: 'shots/online-h24-mobile-barber.png' });
await mobile.tap('#touchMarket');
await mobile.evaluate(() => { for (let i = 0; i < 8; i++) window.__NH.step(.2); });
const after = await mobile.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), y: +window.__NH.player.pos.y.toFixed(2), camX: +window.__NH.camera.position.x.toFixed(2), camY: +window.__NH.camera.position.y.toFixed(2) }));
assert.equal(mResp.status(), 200);
assert.equal(before.peds, 20);
assert.equal(before.traffic, 9);
assert.ok(before.calls <= 120, 'mobile calls ' + before.calls);
assert.ok(before.triangles <= 71000, 'mobile tris ' + before.triangles);
assert.equal(before.button.display, 'flex');
assert.equal(before.button.label, '进入');
assert.ok(before.button.w >= 48 && before.button.h >= 48);
assert.match(before.prompt, /BARBER/);
assert.ok(after.x < -19.5, 'mobile enter failed x=' + after.x);
assert.equal(after.y, .34);
assert.ok(after.camX < -17.5, 'online indoor camera outside shop: ' + after.camX);
assert.ok(after.camY < 4.3, 'online indoor camera above ceiling: ' + after.camY);
await mobile.screenshot({ path: 'shots/online-h24-mobile-inside.png' });

assert.deepEqual(errors, []);
assert.deepEqual(mErrors, []);
for (const f of ['shots/online-h24-desktop-barber.png','shots/online-h24-mobile-barber.png','shots/online-h24-mobile-inside.png']) {
  assert.ok(fs.statSync(f).size > 20000, 'screenshot too small ' + f);
}
console.log(JSON.stringify({ desktop, before, after, errors, failed, mErrors, mFailed }, null, 2));
console.log('online ok');
await browser.close();
