import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: 'new',
  args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + process.cwd() + '/neon-harbor-desktop.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 500));
const stats = await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(false); N.teleport(0, 24, false); N.step(.2);
  let facades = 0, shutters = 0;
  N.scene.traverse(o => { if (o.name === 'facade-details') facades++; if (o.name === 'shop-shutters') shutters++; });
  return { h14: window.__H14, facades, shutters };
});
assert.ok(stats.h14, 'H14 stats missing');
assert.ok(stats.h14.balconies >= 20, 'too few balconies: ' + stats.h14.balconies);
assert.ok(stats.h14.shutters >= 8, 'too few shop shutters: ' + stats.h14.shutters);
assert.equal(stats.facades, 1, 'facade-details mesh missing');
assert.equal(stats.shutters, 1, 'shop-shutters mesh missing');
assert.equal(errs.length, 0, 'page errors: ' + errs.join(' | '));
await page.screenshot({ path: 'shots/h14-spawn-1280.png' });
await page.evaluate(() => { const N = window.__NH; N.teleport(9, -42, false); N.look(-Math.PI / 2, .10, 3.2); N.step(.2); });
await new Promise(r => setTimeout(r, 250));
await page.screenshot({ path: 'shots/h14-shutter-1280.png' });
console.log(JSON.stringify({ stats, errors: errs }, null, 2));
console.log('ok');
await browser.close();
