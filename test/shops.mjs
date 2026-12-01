import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';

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

const stats = await page.evaluate(() => {
  const N = window.__NH; N.autoStep(false);
  return { h15: window.__H15, shops: N.shops, portal: null };
});
assert.equal(stats.h15.shops, 4, 'expected four walk-in shops after H19');
assert.equal(stats.h15.vendors, 4, 'expected four shop vendors after H19');
assert.ok(stats.h15.triangles > 1000, 'shop geometry missing');
assert.equal(stats.shops.list.length, 4, 'shop list missing');

// Outside 24H MART: prompt names the shop and E enters through the real door.
await page.evaluate(() => { const N = window.__NH; N.teleport(-15.5, 18, false); N.look(Math.PI / 2, .24, 7); N.step(.2); });
const outside = await page.evaluate(() => ({ portal: window.__NH.portal(), near: window.__NH.nearShop('mart'), prompt: document.getElementById('prompt').textContent.trim() }));
assert.equal(outside.portal.id, 'mart');
assert.equal(outside.near, true);
assert.match(outside.prompt, /24H MART/);
await page.screenshot({ path: 'shots/h15-mart-1280.png' });
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.15));
const entered = await page.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), y: +window.__NH.player.pos.y.toFixed(2), z: +window.__NH.player.pos.z.toFixed(2) }));
assert.ok(entered.x < -19.5, 'did not enter mart: ' + entered.x);
assert.equal(entered.y, .34);
assert.equal(entered.z, 18);

// The door is physical: walking west from the sidewalk gets inside without E.
await page.evaluate(() => { const N = window.__NH; N.teleport(-15.5, 18, false); N.setKeys({ KeyW: true }); N.step(2.0); N.setKeys({}); });
const walked = await page.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), y: +window.__NH.player.pos.y.toFixed(2) }));
assert.ok(walked.x < -19, 'physical walk blocked at x=' + walked.x);
assert.equal(walked.y, .34);

// Mart purchase: 60 HP + 30, armor 0 + 25, cash 500 - 45.
await page.evaluate(() => { const N = window.__NH; N.player.cash = 500; N.player.hp = 60; N.player.armor = 0; N.teleport(-31.0, 18, false); N.step(.1); });
const mart = await page.evaluate(() => ({
  vendor: window.__NH.nearVendor()?.name || null,
  prompt: document.getElementById('prompt').textContent.trim()
}));
assert.equal(mart.vendor, '便利店套餐');
assert.match(mart.prompt, /生命 \+30/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.05));
const bought = await page.evaluate(() => ({ cash: window.__NH.player.cash, hp: window.__NH.player.hp, armor: window.__NH.player.armor, toast: document.getElementById('toast').textContent }));
assert.equal(bought.cash, 455);
assert.ok(bought.hp >= 90 && bought.hp <= 91, 'mart HP wrong: ' + bought.hp);
assert.equal(bought.armor, 25);
assert.match(bought.toast, /24H MART · 便利店套餐/);

// Noodle shop: enter with E and buy +55 HP for $28.
await page.evaluate(() => { const N = window.__NH; N.teleport(-15.5, 64.5, false); N.step(.2); });
const noodlePortal = await page.evaluate(() => window.__NH.portal());
assert.equal(noodlePortal.id, 'noodle');
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.15));
const insideNoodle = await page.evaluate(() => ({ x: +window.__NH.player.pos.x.toFixed(2), z: +window.__NH.player.pos.z.toFixed(2) }));
assert.ok(insideNoodle.x < -19.5);
assert.equal(insideNoodle.z, 64.5);
await page.screenshot({ path: 'shots/h15-noodle-1280.png' });
await page.evaluate(() => { const N = window.__NH; N.player.cash = 500; N.player.hp = 40; N.teleport(-31.0, 64.5, false); N.step(.1); });
const noodle = await page.evaluate(() => ({ vendor: window.__NH.nearVendor()?.name || null, prompt: document.getElementById('prompt').textContent.trim() }));
assert.equal(noodle.vendor, '招牌牛肉面');
assert.match(noodle.prompt, /生命 \+55/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.05));
const ate = await page.evaluate(() => ({ cash: window.__NH.player.cash, hp: window.__NH.player.hp, toast: document.getElementById('toast').textContent }));
assert.equal(ate.cash, 472);
assert.ok(ate.hp >= 95 && ate.hp <= 96, 'noodle HP wrong: ' + ate.hp);
assert.match(ate.toast, /NOODLE HOUSE · 招牌牛肉面/);

// Mobile: same generic touch button enters the mart and then buys from the counter.
const mobile = await browser.newPage();
await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const mErrors = []; mobile.on('pageerror', e => mErrors.push(e.message));
await mobile.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await mobile.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await mobile.click('#startBtn');
await new Promise(r => setTimeout(r, 350));
await mobile.evaluate(() => { const N = window.__NH; N.teleport(-15.5, 18, false); N.step(.3); });
const mBtn = await mobile.evaluate(() => {
  const b = document.getElementById('touchMarket'), r = b.getBoundingClientRect();
  return { display: getComputedStyle(b).display, label: b.querySelector('span').textContent, w: Math.round(r.width), h: Math.round(r.height) };
});
assert.equal(mBtn.display, 'flex');
assert.equal(mBtn.label, '进入');
assert.ok(mBtn.w >= 48 && mBtn.h >= 48);
await mobile.click('#touchMarket');
await mobile.evaluate(() => window.__NH.step(.15));
const mEntered = await mobile.evaluate(() => +window.__NH.player.pos.x.toFixed(2));
assert.ok(mEntered < -19.5, 'mobile enter failed: ' + mEntered);
await mobile.evaluate(() => { const N = window.__NH; N.player.cash = 500; N.player.hp = 60; N.player.armor = 0; N.teleport(-31.0, 18, false); N.step(.2); });
const mBuy = await mobile.evaluate(() => {
  const b = document.getElementById('touchMarket');
  return { display: getComputedStyle(b).display, label: b.querySelector('span').textContent, name: window.__NH.nearVendor()?.name || null };
});
assert.equal(mBuy.display, 'flex');
assert.equal(mBuy.label, '买');
assert.equal(mBuy.name, '便利店套餐');
await mobile.click('#touchMarket');
await mobile.evaluate(() => window.__NH.step(.05));
const mBought = await mobile.evaluate(() => ({ cash: window.__NH.player.cash, armor: window.__NH.player.armor }));
assert.equal(mBought.cash, 455);
assert.equal(mBought.armor, 25);

assert.deepEqual(mErrors, []);
assert.deepEqual(errors, []);
console.log(JSON.stringify({ stats, outside, entered, walked, mart, bought, noodlePortal: noodlePortal.id, insideNoodle, noodle, ate, mBtn, mEntered, mBuy, mBought, errors }, null, 2));
console.log('ok');
await browser.close();
