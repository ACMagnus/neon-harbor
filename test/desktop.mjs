import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + process.cwd() + '/neon-harbor-desktop.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 300));
const start = await page.evaluate(() => ({
  mobile: document.body.classList.contains('mobile'),
  touchHidden: document.getElementById('touch').hidden,
  help: document.getElementById('helpMini').textContent.replace(/\s+/g, ' ').trim(),
  speedo: getComputedStyle(document.getElementById('speedo')).display
}));
assert.equal(start.mobile, false, 'desktop detected as mobile');
assert.equal(start.touchHidden, true, 'touch layer visible on desktop');
assert.match(start.help, /WASD/, 'desktop help missing WASD');
await page.evaluate(() => { const N = window.__NH; N.teleport(4, 37, true); N.player.inCar.speed = 0; N.step(.3); N.setKeys({ KeyW: true }); N.step(1.2); N.setKeys({}); N.step(.2); });
const car = await page.evaluate(() => ({
  inCar: !!window.__NH.player.inCar,
  speed: +(window.__NH.player.inCar?.speed || 0).toFixed(2),
  speedo: getComputedStyle(document.getElementById('speedo')).display,
  speedText: document.getElementById('speedNum').textContent,
  touchHidden: document.getElementById('touch').hidden
}));
assert.equal(car.inCar, true, 'desktop car enter failed');
assert.ok(car.speed > 1, 'W did not accelerate car');
assert.notEqual(car.speedo, 'none', 'desktop speedometer hidden');
assert.equal(errs.length, 0, 'page errors: ' + errs.join(' | '));
console.log(JSON.stringify({ start, car, errors: errs }, null, 2));
console.log('ok');
await browser.close();
