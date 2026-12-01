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
await new Promise(r => setTimeout(r, 400));

const base = await page.evaluate(() => {
  const N = window.__NH; N.autoStep(false);
  return { h15: window.__H15, h18: window.__H18, h19: window.__H19, shops: N.shops, errors: window.__NH.errors };
});
assert.equal(base.h19.shops, 6);
assert.equal(base.h19.vendors, 6);
assert.equal(base.h19.newShops.length, 2);
assert.deepEqual(base.h19.newShops.map(s => s.id), ['pharmacy', 'pawn']);
assert.deepEqual(base.h19.newShops.map(s => s.entrance.z), [-18, -58]);
assert.equal(base.h19.newShopTriangles, 1836, 'new shop triangles changed');
assert.equal(base.h19.totalShopTriangles, 5528, 'total shop triangles changed');
assert.equal(base.h19.shopTrianglesById.mart, 1092);
assert.equal(base.h19.shopTrianglesById.noodle, 1304);
assert.equal(base.h19.shopTrianglesById.pharmacy, 912);
assert.equal(base.h19.shopTrianglesById.pawn, 924);
for (const s of base.h19.newShops) {
  assert.ok(s.triangles > 850, s.id + ' interior too thin');
  assert.equal(s.glassQuads, 2, s.id + ' glass reflection quads');
}
assert.equal(base.h19.newShops[0].signBars, 94);
assert.equal(base.h19.newShops[0].signTriangles, 1128);
assert.equal(base.h19.newShops[1].signBars, 52);
assert.equal(base.h19.newShops[1].signTriangles, 624);
assert.equal(base.h19.mobileFlatSigns.length, 0, 'desktop should keep physical letters');
assert.equal(base.shops.list.length, 6);
assert.equal(base.shops.vendors.length, 6);

// PHARMACY: prompt, E entrance, physical door, then $35 medkit.
await page.evaluate(() => { const N = window.__NH; N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; }); N.teleport(-15.5, -18, false); N.look(Math.PI / 2, .22, 7); N.step(.2); });
const pharmOutside = await page.evaluate(() => ({ portal: window.__NH.portal(), near: window.__NH.nearShop('pharmacy'), prompt: document.getElementById('prompt').textContent.trim() }));
assert.equal(pharmOutside.portal.id, 'pharmacy');
assert.equal(pharmOutside.near, true);
assert.match(pharmOutside.prompt, /PHARMACY/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.15));
const pharmEntered = await page.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), y: +window.__NH.player.pos.y.toFixed(2), z: +window.__NH.player.pos.z.toFixed(2) }));
assert.ok(pharmEntered.x < -19.5, 'did not enter pharmacy: ' + pharmEntered.x);
assert.equal(pharmEntered.y, .34);
assert.equal(pharmEntered.z, -18);

// The door is a real 6m gap in the collision shell.
await page.evaluate(() => { const N = window.__NH; N.teleport(-15.5, -18, false); N.setKeys({ KeyW: true }); N.step(2.0); N.setKeys({}); });
const pharmWalked = await page.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), y: +window.__NH.player.pos.y.toFixed(2) }));
assert.ok(pharmWalked.x < -19, 'pharmacy physical walk blocked at x=' + pharmWalked.x);
assert.equal(pharmWalked.y, .34);

await page.evaluate(() => { const N = window.__NH; N.player.cash = 500; N.player.hp = 60; N.player.armor = 0; N.teleport(-31.0, -18, false); N.step(.1); });
const pharmVendor = await page.evaluate(() => ({ name: window.__NH.nearVendor()?.name || null, prompt: document.getElementById('prompt').textContent.trim() }));
assert.equal(pharmVendor.name, '急救包');
assert.match(pharmVendor.prompt, /生命 \+35/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.05));
const pharmBought = await page.evaluate(() => ({ cash: window.__NH.player.cash, hp: window.__NH.player.hp, armor: window.__NH.player.armor, toast: document.getElementById('toast').textContent }));
assert.equal(pharmBought.cash, 465);
assert.ok(pharmBought.hp >= 94.9 && pharmBought.hp <= 95.1, 'pharmacy HP wrong: ' + pharmBought.hp);
assert.equal(pharmBought.armor, 10);
assert.match(pharmBought.toast, /PHARMACY · 急救包/);

// PAWN SHOP: $58 used armor, separate caged interior.
await page.evaluate(() => { const N = window.__NH; N.teleport(-15.5, -58, false); N.step(.2); });
const pawnPortal = await page.evaluate(() => window.__NH.portal());
assert.equal(pawnPortal.id, 'pawn');
assert.match(await page.evaluate(() => document.getElementById('prompt').textContent.trim()), /PAWN SHOP/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.15));
const pawnEntered = await page.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), z: +window.__NH.player.pos.z.toFixed(2) }));
assert.ok(pawnEntered.x < -19.5);
assert.equal(pawnEntered.z, -58);
await page.evaluate(() => { const N = window.__NH; N.player.cash = 500; N.player.armor = 0; N.teleport(-31.0, -58, false); N.step(.1); });
const pawnVendor = await page.evaluate(() => ({ name: window.__NH.nearVendor()?.name || null, prompt: document.getElementById('prompt').textContent.trim() }));
assert.equal(pawnVendor.name, '二手防弹衣');
assert.match(pawnVendor.prompt, /护甲 \+45/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.05));
const pawnBought = await page.evaluate(() => ({ cash: window.__NH.player.cash, armor: window.__NH.player.armor, toast: document.getElementById('toast').textContent }));
assert.equal(pawnBought.cash, 442);
assert.equal(pawnBought.armor, 45);
assert.match(pawnBought.toast, /PAWN SHOP · 二手防弹衣/);

async function frame(x, z, file, yaw = Math.PI / 2, pitch = .17, dist = 7.2) {
  await page.evaluate(({ x, z, yaw, pitch, dist }) => {
    const N = window.__NH;
    N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; });
    N.teleport(x, z, false); N.look(yaw, pitch, dist); N.step(.45);
  }, { x, z, yaw, pitch, dist });
  await page.screenshot({ path: file });
}
await frame(-12.2, -18, 'shots/h19-pharmacy.png');
await frame(-12.2, -58, 'shots/h19-pawn.png');
await frame(-21.5, -18, 'shots/h19-pharmacy-inside.png', Math.PI / 2, .10, 5.0);
await frame(-21.5, -58, 'shots/h19-pawn-inside.png', Math.PI / 2, .10, 5.0);
assert.ok(fs.statSync('shots/h19-pharmacy.png').size > 20000);
assert.ok(fs.statSync('shots/h19-pawn.png').size > 20000);

// Mobile: one atlas draw call carries all four fascia signs; new shops use the
// painted title instead of extruded letters. Touch enter/buy still works.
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
  N.teleport(-13.4, -18, false); N.look(Math.PI / 2, .27, 8.8); N.step(.45);
  const b = document.getElementById('touchMarket'), r = b.getBoundingClientRect();
  return {
    h19: window.__H19,
    atlas: !!N.scene.getObjectByName('shop-signs-mobile'),
    individual: !!N.scene.getObjectByName('shop-sign-pharmacy'),
    button: { display: getComputedStyle(b).display, label: b.querySelector('span').textContent, w: Math.round(r.width), h: Math.round(r.height) },
    prompt: document.getElementById('prompt').textContent.trim()
  };
});
assert.equal(mobileBase.h19.mobileSignAtlas, 6);
assert.equal(mobileBase.h19.mobileSignDrawCalls, 1);
assert.deepEqual(mobileBase.h19.mobileFlatSigns, ['pharmacy', 'pawn', 'barber', 'hardware']);
assert.equal(mobileBase.atlas, true);
assert.equal(mobileBase.individual, false);
assert.equal(mobileBase.button.display, 'flex');
assert.equal(mobileBase.button.label, '进入');
assert.ok(mobileBase.button.w >= 48 && mobileBase.button.h >= 48);
assert.match(mobileBase.prompt, /PHARMACY/);
await mobile.screenshot({ path: 'shots/h19-mobile-pharmacy.png' });
await mobile.click('#touchMarket');
await mobile.evaluate(() => window.__NH.step(.15));
const mEntered = await mobile.evaluate(() => +window.__NH.player.pos.x.toFixed(2));
assert.ok(mEntered < -19.5, 'mobile pharmacy enter failed: ' + mEntered);
await mobile.evaluate(() => { const N = window.__NH; N.player.cash = 500; N.player.hp = 60; N.player.armor = 0; N.teleport(-31.0, -18, false); N.step(.2); });
const mBuy = await mobile.evaluate(() => {
  const b = document.getElementById('touchMarket');
  return { display: getComputedStyle(b).display, label: b.querySelector('span').textContent, name: window.__NH.nearVendor()?.name || null };
});
assert.equal(mBuy.display, 'flex');
assert.equal(mBuy.label, '买');
assert.equal(mBuy.name, '急救包');
await mobile.click('#touchMarket');
await mobile.evaluate(() => window.__NH.step(.05));
const mBought = await mobile.evaluate(() => ({ cash: window.__NH.player.cash, hp: window.__NH.player.hp, armor: window.__NH.player.armor }));
assert.equal(mBought.cash, 465);
assert.ok(mBought.hp >= 94.9 && mBought.hp <= 95.1, 'mobile pharmacy HP wrong: ' + mBought.hp);
assert.equal(mBought.armor, 10);

assert.deepEqual(errors, []);
assert.deepEqual(mErrors, []);
console.log(JSON.stringify({ base, pharmOutside, pharmEntered, pharmWalked, pharmVendor, pharmBought, pawnPortal: pawnPortal.id, pawnEntered, pawnVendor, pawnBought, mobileBase, mEntered, mBuy, mBought, errors, mErrors }, null, 2));
console.log('ok');
await browser.close();
