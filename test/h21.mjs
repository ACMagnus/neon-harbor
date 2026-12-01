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
  const props = N.scene.getObjectByName('shop-detail-props');
  const decals = N.scene.getObjectByName('shop-detail-decals');
  const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  return {
    h21: window.__H21, h20: window.__H20, h19: window.__H19, h18: window.__H18,
    props: props ? { tris: tri(props.geometry), type: props.material.type } : null,
    decals: decals ? { tris: tri(decals.geometry), mapW: decals.material.map.image.width, mapH: decals.material.map.image.height, renderOrder: decals.renderOrder } : null,
    errors: window.__NH.errors || []
  };
});
assert.equal(base.h21.shops, 6, 'expected six walk-in shops');
assert.equal(base.h21.atlasCells, 18);
assert.deepEqual(base.h21.atlasSize, [1024, 512]);
assert.equal(base.h21.detailQuads, 24);
assert.equal(base.h21.detailTriangles, 48);
assert.equal(base.h21.detailDrawCalls, 1);
assert.equal(base.h21.barberPoleBands, 6);
assert.equal(base.h21.barberPoleTriangles, 96);
assert.equal(base.h21.hardwareProps, 4);
assert.equal(base.h21.hardwarePropTriangles, 92);
assert.equal(base.h21.exteriorPropTriangles, 284);
assert.equal(base.h21.newDrawCalls, 2);
assert.equal(base.props.tris, 284);
assert.equal(base.decals.tris, 48);
assert.equal(base.decals.mapW, 1024);
assert.equal(base.decals.mapH, 512);
assert.equal(base.h20.totalShopTriangles, 5528, 'H20 shop triangles must stay stable');
assert.equal(base.h20.totalNeonTriangles, 5888, 'H20 neon triangles must stay stable');
assert.equal(base.h19.totalShopTriangles, 5528);
assert.equal(base.h18.signBars, 420);
assert.equal(base.h18.signTriangles, 5040);

const barber = base.h21.detailEntries.find(e => e.id === 'barber');
const hardware = base.h21.detailEntries.find(e => e.id === 'hardware');
assert.deepEqual(barber.mat, { x: -16.38, y: .292, z: -38 });
assert.deepEqual(barber.plaque, { x: -16.955, y: 2.12, z: -41.18 });
assert.deepEqual(barber.blade, { x: -16.37, y: 3.16, z: -34.68 });
assert.equal(hardware.mat.z, -98);
assert.ok(Math.abs(hardware.plaque.z + 101.18) < .001);
assert.equal(hardware.blade.z, -94.68);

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
await page.screenshot({ path: 'shots/h21-map.png' });
await page.evaluate(() => window.__NH.closeMap());

async function frame(x, z, file, yaw = Math.PI / 2, pitch = .18, dist = 7.2) {
  await page.evaluate(({ x, z, yaw, pitch, dist }) => {
    const N = window.__NH;
    N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; });
    N.teleport(x, z, false); N.look(yaw, pitch, dist); N.step(.4);
  }, { x, z, yaw, pitch, dist });
  await page.screenshot({ path: file });
}
await frame(-11.8, -38, 'shots/h21-barber.png');
await frame(-11.8, -98, 'shots/h21-hardware.png');
await frame(-14.3, -40.8, 'shots/h21-detail-plaque.png', 1.10, .08, 4.2);
for (const f of ['shots/h21-barber.png', 'shots/h21-hardware.png', 'shots/h21-detail-plaque.png', 'shots/h21-map.png']) {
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
  return {
    h21: window.__H21,
    peds: N.peds.length,
    calls: info.render.calls,
    triangles: info.render.triangles,
    decals: !!N.scene.getObjectByName('shop-detail-decals'),
    props: !!N.scene.getObjectByName('shop-detail-props'),
    button: { display: getComputedStyle(b).display, label: b.querySelector('span').textContent, w: Math.round(r.width), h: Math.round(r.height) },
    prompt: document.getElementById('prompt').textContent.trim()
  };
});
assert.equal(mobileBase.h21.detailDrawCalls, 1);
assert.equal(mobileBase.peds, 20, 'mobile pedestrian LOD changed');
assert.ok(mobileBase.calls <= 120, 'mobile calls too high: ' + mobileBase.calls);
assert.ok(mobileBase.triangles <= 71000, 'mobile triangles too high: ' + mobileBase.triangles);
assert.equal(mobileBase.decals, true);
assert.equal(mobileBase.props, true);
assert.equal(mobileBase.button.display, 'flex');
assert.equal(mobileBase.button.label, '进入');
assert.ok(mobileBase.button.w >= 48 && mobileBase.button.h >= 48);
assert.match(mobileBase.prompt, /BARBER/);
await mobile.screenshot({ path: 'shots/h21-mobile-barber.png' });
assert.ok(fs.statSync('shots/h21-mobile-barber.png').size > 20000);

assert.deepEqual(base.errors, []);
assert.deepEqual(errors, []);
assert.deepEqual(mErrors, []);
console.log(JSON.stringify({ base, portal, entered, mobileBase, errors, mErrors }, null, 2));
console.log('ok');
await browser.close();
