import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';
import fs from 'node:fs';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: 'new',
  args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 450));

const base = await page.evaluate(() => {
  const N = window.__NH; N.autoStep(false);
  const mesh = N.scene.getObjectByName('shop-street-dressing');
  const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  return {
    h22: window.__H22, h21: window.__H21, h20: window.__H20, h19: window.__H19, h18: window.__H18,
    dressing: mesh ? { tris: tri(mesh.geometry), type: mesh.material.type, shadow: mesh.receiveShadow } : null,
    favicon: document.querySelector('link[rel="icon"]')?.getAttribute('href') || null,
    errors: window.__NH.errors || []
  };
});
assert.equal(base.h22.shops, 6);
assert.equal(base.h22.awnings, 6);
assert.equal(base.h22.awningPanels, 18);
assert.equal(base.h22.awningBrackets, 12);
assert.equal(base.h22.doorSteps, 12);
assert.equal(base.h22.doorPulls, 12);
assert.equal(base.h22.triangles, 720);
assert.equal(base.h22.drawCalls, 1);
assert.deepEqual(base.h22.mobilePedHead, [9, 7]);
assert.equal(base.h22.mobilePedEyes, true);
assert.equal(base.h22.mobileTreeLobes, 3);
assert.equal(base.h22.mobileTraffic, 26);
assert.equal(base.dressing.tris, 720);
assert.equal(base.dressing.type, 'MeshStandardMaterial');
assert.equal(base.dressing.shadow, true);
assert.equal(base.favicon, 'data:,');
assert.equal(base.h21.exteriorPropTriangles, 284);
assert.equal(base.h21.detailQuads, 24);
assert.equal(base.h21.detailTriangles, 48);
assert.equal(base.h21.newDrawCalls, 2);
assert.equal(base.h20.totalShopTriangles, 5528);
assert.equal(base.h20.totalNeonTriangles, 5888);
assert.equal(base.h18.signBars, 420);
assert.equal(base.h18.signTriangles, 5040);
const barber = base.h22.awningEntries.find(e => e.id === 'barber');
const hardware = base.h22.awningEntries.find(e => e.id === 'hardware');
assert.deepEqual(barber, { id: 'barber', x: -16.19, y: 3.7, z: -38, out: 1.62, width: 8.4 });
assert.equal(hardware.z, -98);
const pharmacyPin = base.h22.mapPins.find(p => p.id === 'pharmacy');
const pawnPin = base.h22.mapPins.find(p => p.id === 'pawn');
assert.deepEqual(pharmacyPin, { id: 'pharmacy', ox: 20, oy: 24 });
assert.deepEqual(pawnPin, { id: 'pawn', ox: 20, oy: -24 });

// The awning is overhead, but the 6m doorway must still be enterable.
await page.evaluate(() => { const N = window.__NH; N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; }); N.teleport(-15.5, -38, false); N.look(Math.PI / 2, .2, 7); N.step(.2); });
const portal = await page.evaluate(() => ({ portal: window.__NH.portal(), prompt: document.getElementById('prompt').textContent.trim() }));
assert.equal(portal.portal.id, 'barber');
assert.match(portal.prompt, /BARBER/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.15));
const entered = await page.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), y: +window.__NH.player.pos.y.toFixed(2) }));
assert.ok(entered.x < -19.5, 'barber entry regressed: ' + entered.x);
assert.equal(entered.y, .34);

await page.evaluate(() => { const N = window.__NH; N.openMap(); N.drawMap(); });
await new Promise(r => setTimeout(r, 220));
await page.screenshot({ path: 'shots/h22-map.png' });
await page.evaluate(() => window.__NH.closeMap());

async function frame(x, z, file, yaw = Math.PI / 2, pitch = .10, dist = 7.6) {
  await page.evaluate(({ x, z, yaw, pitch, dist }) => {
    const N = window.__NH;
    N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; });
    N.teleport(x, z, false); N.look(yaw, pitch, dist); N.step(.4);
  }, { x, z, yaw, pitch, dist });
  await page.screenshot({ path: file });
}
await frame(-12.2, -38, 'shots/h22-barber.png');
await frame(-12.2, -98, 'shots/h22-hardware.png');
await frame(-13.8, -38, 'shots/h22-awning-close.png', 1.18, .02, 4.8);
for (const f of ['shots/h22-barber.png', 'shots/h22-hardware.png', 'shots/h22-awning-close.png', 'shots/h22-map.png']) {
  assert.ok(fs.statSync(f).size > 20000, 'screenshot too small: ' + f);
}

const mobile = await browser.newPage();
await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const mErrors = []; mobile.on('pageerror', e => mErrors.push(e.message));
await mobile.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await mobile.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await mobile.click('#startBtn');
await new Promise(r => setTimeout(r, 350));
const mobileBase = await mobile.evaluate(() => {
  const N = window.__NH; N.autoStep(false);
  N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; });
  N.teleport(-13.4, -38, false); N.look(Math.PI / 2, .24, 8.8); N.step(.45);
  const b = document.getElementById('touchMarket'), r = b.getBoundingClientRect(), info = N.renderer.info;
  const mesh = N.scene.getObjectByName('shop-street-dressing');
  return {
    h22: window.__H22,
    peds: N.peds.length,
    traffic: N.traffic.length,
    calls: info.render.calls,
    triangles: info.render.triangles,
    dressing: !!mesh,
    button: { display: getComputedStyle(b).display, label: b.querySelector('span').textContent, w: Math.round(r.width), h: Math.round(r.height) },
    prompt: document.getElementById('prompt').textContent.trim(),
    favicon: document.querySelector('link[rel="icon"]')?.getAttribute('href') || null
  };
});
assert.equal(mobileBase.h22.drawCalls, 1);
assert.equal(mobileBase.h22.mobileTraffic, 9);
assert.deepEqual(mobileBase.h22.mobilePedHead, [6, 4]);
assert.equal(mobileBase.h22.mobilePedEyes, false);
assert.equal(mobileBase.h22.mobileTreeLobes, 2);
assert.equal(mobileBase.peds, 20, 'mobile pedestrian count changed');
assert.equal(mobileBase.traffic, 9, 'mobile traffic LOD changed');
assert.ok(mobileBase.calls <= 120, 'mobile calls too high: ' + mobileBase.calls);
assert.ok(mobileBase.triangles <= 71000, 'mobile triangles too high: ' + mobileBase.triangles);
assert.equal(mobileBase.dressing, true);
assert.equal(mobileBase.button.display, 'flex');
assert.equal(mobileBase.button.label, '进入');
assert.ok(mobileBase.button.w >= 48 && mobileBase.button.h >= 48);
assert.match(mobileBase.prompt, /BARBER/);
assert.equal(mobileBase.favicon, 'data:,');
await mobile.screenshot({ path: 'shots/h22-mobile-barber.png' });
assert.ok(fs.statSync('shots/h22-mobile-barber.png').size > 20000);

assert.deepEqual(base.errors, []);
assert.deepEqual(errors, []);
assert.deepEqual(mErrors, []);
console.log(JSON.stringify({ base, portal, entered, mobileBase, errors, mErrors }, null, 2));
console.log('ok');
await browser.close();
