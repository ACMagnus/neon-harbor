import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 300));

const foot = await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(true); N.teleport(0, 24, false); N.look(0, .34, 8.8); N.step(1);
  const r = N.renderer.info;
  return { calls: r.render.calls, triangles: r.render.triangles, points: r.render.points, geometries: r.memory.geometries, textures: r.memory.textures, peds: N.peds.length, traffic: N.traffic.length };
});
const car = await page.evaluate(() => {
  const N = window.__NH;
  N.teleport(4, 37, true); N.player.inCar.speed = 0; N.step(.5);
  const r = N.renderer.info;
  return { calls: r.render.calls, triangles: r.render.triangles, points: r.render.points };
});
assert.ok(foot.calls <= 120, 'foot draw calls too high: ' + foot.calls);
// H21 keeps the 72k hard ceiling but adds a stricter 71k walking target:
// storefront mats/blade signs/props must not push the mobile frame over it.
assert.ok(foot.triangles <= 71000, 'foot triangles too high: ' + foot.triangles);
assert.ok(car.calls <= 120, 'car draw calls too high: ' + car.calls);
assert.ok(car.triangles <= 76000, 'car triangles too high: ' + car.triangles);
assert.equal(errs.length, 0, 'page errors: ' + errs.join(' | '));
console.log(JSON.stringify({ foot, car, errors: errs }, null, 2));
console.log('ok');
await browser.close();
