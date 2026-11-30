import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: 'new',
  args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--window-size=1280,800']
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('file:///home/user/Doubao/chats/38450328460759042/neon-harbor/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 250));

const base = await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(true);
  N.teleport(-11.5, 23.4, false);
  N.step(.25);
  return {
    garage: N.landmarks.garage,
    objects: ['garage-pad', 'garage-trim', 'garage-ring', 'garage-sign', 'garage-sub-sign', 'garage-posts'].map(n => !!N.scene.getObjectByName(n)),
    prompt: document.getElementById('prompt').textContent,
    promptHidden: document.getElementById('prompt').hidden
  };
});
assert.equal(base.garage.sign, 'GARAGE');
assert.equal(base.garage.spawnX, -6.2);
assert.ok(base.objects.every(Boolean), 'garage scene objects missing');
assert.equal(base.promptHidden, false);
assert.match(base.prompt, /车库/);

await page.keyboard.press('KeyE');
await new Promise(r => setTimeout(r, 100));
const opened = await page.evaluate(() => ({
  open: window.__NH.garageOpen,
  panel: !document.getElementById('garage').hidden,
  options: [...document.querySelectorAll('[data-car]')].map(b => b.dataset.car)
}));
assert.equal(opened.open, true);
assert.equal(opened.panel, true);
assert.deepEqual(opened.options, ['sedan', 'sports', 'van', 'taxi']);

await page.click('[data-car="sports"]');
await new Promise(r => setTimeout(r, 100));
const picked = await page.evaluate(() => {
  const N = window.__NH;
  N.step(.2);
  const c = N.player.inCar;
  return {
    open: N.garageOpen, panelHidden: document.getElementById('garage').hidden,
    type: c && c.type, isGarage: c && c.isGarage, wanted: N.wanted,
    vhp: document.getElementById('vhp').hidden, vname: document.getElementById('vname').textContent,
    toast: document.getElementById('toast').textContent
  };
});
assert.equal(picked.open, false);
assert.equal(picked.panelHidden, true);
assert.equal(picked.type, 'sports');
assert.equal(picked.isGarage, true);
assert.equal(picked.wanted, 0, 'garage loaner should not raise wanted');
assert.equal(picked.vhp, false, 'vehicle durability HUD should be visible');
assert.match(picked.vname, /^跑车 · 85/);
assert.match(picked.toast, /车库车辆 跑车/);

await page.keyboard.press('KeyG');
await page.evaluate(() => window.__NH.step(.04));
const horn = await page.evaluate(() => ({ count: window.__NH.hornCount, hidden: document.getElementById('horn').hidden }));
assert.equal(horn.count, 1);
assert.equal(horn.hidden, false);

const brakeForward = await page.evaluate(() => {
  const N = window.__NH;
  N.setKeys({ KeyW: true }); N.step(1.0); N.setKeys({ KeyS: true }); N.step(.12);
  return { speed: +N.player.inCar.speed.toFixed(2), color: N.brakeLightColor, opacity: N.brakeLightOpacity };
});
assert.ok(brakeForward.speed > 2, 'car should still move forward while braking');
assert.equal(brakeForward.color, '#ff243f');
assert.ok(brakeForward.opacity > .8, 'brake lamp should be bright');

const reverse = await page.evaluate(() => {
  const N = window.__NH;
  N.step(1.0); N.setKeys({});
  return { speed: +N.player.inCar.speed.toFixed(2), color: N.brakeLightColor, opacity: N.brakeLightOpacity };
});
assert.ok(reverse.speed < -.5, 'holding S should reverse');
assert.equal(reverse.color, '#fff3cf');
assert.ok(reverse.opacity > .8, 'reverse lamp should be bright');

const recycle = await page.evaluate(() => {
  const N = window.__NH;
  const old = N.player.inCar;
  N.openGarage(true);
  N.chooseGarageCar('van');
  N.step(.15);
  return {
    oldRemoved: !old.group.parent, type: N.player.inCar && N.player.inCar.type,
    wanted: N.wanted, vname: document.getElementById('vname').textContent
  };
});
assert.equal(recycle.oldRemoved, true, 'old garage loaner should be removed');
assert.equal(recycle.type, 'van');
assert.equal(recycle.wanted, 0);
assert.match(recycle.vname, /^面包车 · 165/);

console.log(JSON.stringify({ base, opened, picked, horn, brakeForward, reverse, recycle, errors }, null, 2));
assert.deepEqual(errors, []);
await browser.close();
