import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';
import fs from 'node:fs';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: 'new',
  args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 350));
await page.evaluate(() => {
  const N = window.__NH; N.autoStep(false);
  N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; });
  N.teleport(-13.4, -38, false); N.look(Math.PI / 2, .24, 6.2); N.step(.45);
});
await page.tap('#touchMarket');
await page.evaluate(() => { for (let i = 0; i < 8; i++) window.__NH.step(.2); });
const inside = await page.evaluate(() => {
  const N = window.__NH, p = N.player.pos, c = N.camera.position;
  return { player: { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }, camera: { x: +c.x.toFixed(2), y: +c.y.toFixed(2), z: +c.z.toFixed(2) } };
});
await page.screenshot({ path: 'shots/h24-mobile-inside-fixed.png' });
assert.ok(inside.player.x < -19.5);
assert.ok(inside.camera.x < -17.5, 'camera still outside shop: ' + inside.camera.x);
assert.ok(inside.camera.y < 4.3, 'camera above ceiling: ' + inside.camera.y);
assert.deepEqual(errors, []);
assert.ok(fs.statSync('shots/h24-mobile-inside-fixed.png').size > 20000);
console.log(JSON.stringify({ inside, errors }, null, 2), 'ok');
await browser.close();
