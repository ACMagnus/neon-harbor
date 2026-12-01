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
  return { h20: window.__H20, h19: window.__H19, h18: window.__H18, shops: N.shops, errors: window.__NH.errors };
});
assert.equal(base.h20.shops, 6, 'expected six walk-in shops');
assert.equal(base.h20.vendors, 6, 'expected six shop vendors');
assert.deepEqual(base.h20.newShops.map(s => s.id), ['barber', 'hardware']);
assert.deepEqual(base.h20.newShops.map(s => s.entrance.z), [-38, -98]);
assert.equal(base.h20.newShopTriangles, 1296, 'H20 shop triangles changed');
assert.equal(base.h20.totalShopTriangles, 5528, 'total shop triangles changed');
assert.deepEqual(base.h20.shopTrianglesById, { mart: 1092, noodle: 1304, pharmacy: 912, pawn: 924, barber: 660, hardware: 636 });
assert.equal(base.h20.newShops[0].signBars, 65);
assert.equal(base.h20.newShops[0].signTriangles, 780);
assert.equal(base.h20.newShops[1].signBars, 96);
assert.equal(base.h20.newShops[1].signTriangles, 1152);
assert.equal(base.h20.newShops[0].glassQuads, 2);
assert.equal(base.h20.newShops[1].glassQuads, 2);
assert.equal(base.h20.totalNeonTriangles, 5888);
assert.equal(base.shops.list.length, 6);
assert.equal(base.shops.vendors.length, 6);
// H19 pharmacy/pawn stats stay intact.
assert.equal(base.h19.newShopTriangles, 1836);
assert.equal(base.h19.newShops[0].triangles, 912);
assert.equal(base.h19.newShops[1].triangles, 924);
// H18 sign/glass promises still hold with six storefronts.
assert.equal(base.h18.signBars, 420);
assert.equal(base.h18.signTriangles, 5040);
assert.equal(base.h18.fasciaTextures, 6);
assert.equal(base.h18.glassReflections, 12);
assert.equal(base.h18.glassReflectionTriangles, 24);
assert.equal(base.h18.newDrawCalls, 1);

// BARBER: prompt, E entrance, physical door, then $18 shave for +25 HP.
await page.evaluate(() => { const N = window.__NH; N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; }); N.teleport(-15.5, -38, false); N.look(Math.PI / 2, .22, 7); N.step(.2); });
const barberOutside = await page.evaluate(() => ({ portal: window.__NH.portal(), near: window.__NH.nearShop('barber'), prompt: document.getElementById('prompt').textContent.trim() }));
assert.equal(barberOutside.portal.id, 'barber');
assert.equal(barberOutside.near, true);
assert.match(barberOutside.prompt, /BARBER/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.15));
const barberEntered = await page.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), y: +window.__NH.player.pos.y.toFixed(2), z: +window.__NH.player.pos.z.toFixed(2) }));
assert.ok(barberEntered.x < -19.5, 'did not enter barber: ' + barberEntered.x);
assert.equal(barberEntered.y, .34);
assert.equal(barberEntered.z, -38);

await page.evaluate(() => { const N = window.__NH; N.teleport(-15.5, -38, false); N.setKeys({ KeyW: true }); N.step(2.0); N.setKeys({}); });
const barberWalked = await page.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), y: +window.__NH.player.pos.y.toFixed(2) }));
assert.ok(barberWalked.x < -19, 'barber physical walk blocked at x=' + barberWalked.x);
assert.equal(barberWalked.y, .34);

await page.evaluate(() => { const N = window.__NH; N.player.cash = 500; N.player.hp = 50; N.player.armor = 0; N.teleport(-31.0, -38, false); N.step(.1); });
const barberVendor = await page.evaluate(() => ({ name: window.__NH.nearVendor()?.name || null, prompt: document.getElementById('prompt').textContent.trim() }));
assert.equal(barberVendor.name, '修面 + 发型');
assert.match(barberVendor.prompt, /生命 \+25/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.05));
const barberBought = await page.evaluate(() => ({ cash: window.__NH.player.cash, hp: window.__NH.player.hp, armor: window.__NH.player.armor, toast: document.getElementById('toast').textContent }));
assert.equal(barberBought.cash, 482);
assert.ok(barberBought.hp >= 74.9 && barberBought.hp <= 75.1, 'barber HP wrong: ' + barberBought.hp);
assert.equal(barberBought.armor, 0);
assert.match(barberBought.toast, /BARBER · 修面 \+ 发型/);

// HARDWARE: portal, physical door, $48 toolkit gives +15 HP / +20 armor.
await page.evaluate(() => { const N = window.__NH; N.teleport(-15.5, -98, false); N.step(.2); });
const hardwarePortal = await page.evaluate(() => window.__NH.portal());
assert.equal(hardwarePortal.id, 'hardware');
assert.match(await page.evaluate(() => document.getElementById('prompt').textContent.trim()), /HARDWARE/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.15));
const hardwareEntered = await page.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), z: +window.__NH.player.pos.z.toFixed(2) }));
assert.ok(hardwareEntered.x < -19.5);
assert.equal(hardwareEntered.z, -98);
await page.evaluate(() => { const N = window.__NH; N.teleport(-15.5, -98, false); N.setKeys({ KeyW: true }); N.step(2.0); N.setKeys({}); });
const hardwareWalked = await page.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), y: +window.__NH.player.pos.y.toFixed(2) }));
assert.ok(hardwareWalked.x < -19, 'hardware physical walk blocked at x=' + hardwareWalked.x);
assert.equal(hardwareWalked.y, .34);
await page.evaluate(() => { const N = window.__NH; N.player.cash = 500; N.player.hp = 50; N.player.armor = 0; N.teleport(-31.0, -98, false); N.step(.1); });
const hardwareVendor = await page.evaluate(() => ({ name: window.__NH.nearVendor()?.name || null, prompt: document.getElementById('prompt').textContent.trim() }));
assert.equal(hardwareVendor.name, '工具箱');
assert.match(hardwareVendor.prompt, /生命 \+15/);
assert.match(hardwareVendor.prompt, /护甲 \+20/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.05));
const hardwareBought = await page.evaluate(() => ({ cash: window.__NH.player.cash, hp: window.__NH.player.hp, armor: window.__NH.player.armor, toast: document.getElementById('toast').textContent }));
assert.equal(hardwareBought.cash, 452);
assert.ok(hardwareBought.hp >= 64.9 && hardwareBought.hp <= 65.1, 'hardware HP wrong: ' + hardwareBought.hp);
assert.equal(hardwareBought.armor, 20);
assert.match(hardwareBought.toast, /HARDWARE · 工具箱/);

async function frame(x, z, file, yaw = Math.PI / 2, pitch = .17, dist = 7.2) {
  await page.evaluate(({ x, z, yaw, pitch, dist }) => {
    const N = window.__NH;
    N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; });
    N.teleport(x, z, false); N.look(yaw, pitch, dist); N.step(.45);
  }, { x, z, yaw, pitch, dist });
  await page.screenshot({ path: file });
}
await frame(-12.2, -38, 'shots/h20-barber.png');
await frame(-12.2, -98, 'shots/h20-hardware.png');
await frame(-21.5, -38, 'shots/h20-barber-inside.png', Math.PI / 2, .10, 5.2);
await frame(-21.5, -98, 'shots/h20-hardware-inside.png', Math.PI / 2, .10, 5.2);
assert.ok(fs.statSync('shots/h20-barber.png').size > 20000);
assert.ok(fs.statSync('shots/h20-hardware.png').size > 20000);

// Mobile: 6 fascia tiles must stay one draw call; touch enter and buy work.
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
  N.teleport(-13.4, -38, false); N.look(Math.PI / 2, .27, 8.8); N.step(.45);
  const b = document.getElementById('touchMarket'), r = b.getBoundingClientRect();
  const atlas = N.scene.getObjectByName('shop-signs-mobile');
  return {
    h20: window.__H20,
    atlas: !!atlas,
    atlasW: atlas?.material.map.image.width || 0,
    individual: !!N.scene.getObjectByName('shop-sign-barber'),
    button: { display: getComputedStyle(b).display, label: b.querySelector('span').textContent, w: Math.round(r.width), h: Math.round(r.height) },
    prompt: document.getElementById('prompt').textContent.trim()
  };
});
assert.equal(mobileBase.h20.mobileSignAtlas, 6);
assert.equal(mobileBase.h20.mobileSignDrawCalls, 1);
assert.deepEqual(mobileBase.h20.mobileFlatSigns, ['pharmacy', 'pawn', 'barber', 'hardware']);
assert.equal(mobileBase.atlas, true);
assert.equal(mobileBase.atlasW, 3072);
assert.equal(mobileBase.individual, false);
assert.equal(mobileBase.button.display, 'flex');
assert.equal(mobileBase.button.label, '进入');
assert.ok(mobileBase.button.w >= 48 && mobileBase.button.h >= 48);
assert.match(mobileBase.prompt, /BARBER/);
await mobile.screenshot({ path: 'shots/h20-mobile-barber.png' });
await mobile.click('#touchMarket');
await mobile.evaluate(() => window.__NH.step(.15));
const mEntered = await mobile.evaluate(() => +window.__NH.player.pos.x.toFixed(2));
assert.ok(mEntered < -19.5, 'mobile barber enter failed: ' + mEntered);
await mobile.evaluate(() => { const N = window.__NH; N.player.cash = 500; N.player.hp = 50; N.player.armor = 0; N.teleport(-31.0, -38, false); N.step(.2); });
const mBuy = await mobile.evaluate(() => {
  const b = document.getElementById('touchMarket');
  return { display: getComputedStyle(b).display, label: b.querySelector('span').textContent, name: window.__NH.nearVendor()?.name || null };
});
assert.equal(mBuy.display, 'flex');
assert.equal(mBuy.label, '买');
assert.equal(mBuy.name, '修面 + 发型');
await mobile.click('#touchMarket');
await mobile.evaluate(() => window.__NH.step(.05));
const mBought = await mobile.evaluate(() => ({ cash: window.__NH.player.cash, hp: window.__NH.player.hp }));
assert.equal(mBought.cash, 482);
assert.ok(mBought.hp >= 74.9 && mBought.hp <= 75.1, 'mobile barber HP wrong: ' + mBought.hp);

assert.deepEqual(errors, []);
assert.deepEqual(mErrors, []);
console.log(JSON.stringify({ base, barberOutside, barberEntered, barberWalked, barberVendor, barberBought, hardwarePortal: hardwarePortal.id, hardwareEntered, hardwareWalked, hardwareVendor, hardwareBought, mobileBase, mEntered, mBuy, mBought, errors, mErrors }, null, 2));
console.log('ok');
await browser.close();
