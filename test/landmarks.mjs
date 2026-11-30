import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 300));

const out = await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(true);
  const arch = N.landmarks.arch, nova = N.landmarks.nova;
  N.teleport(0, 150, false);
  N.look(Math.PI, .22, 11.5);
  N.step(1.2);
  return {
    arch, nova,
    archObj: !!N.scene.getObjectByName('landmark-arch'),
    archSign: !!N.scene.getObjectByName('landmark-arch-sign'),
    novaObj: !!N.scene.getObjectByName('landmark-nova'),
    novaSign: !!N.scene.getObjectByName('landmark-nova-sign'),
    calls: N.renderer.info.render.calls,
    triangles: N.renderer.info.render.triangles
  };
});
await page.screenshot({ path: 'shots/landmarks-arch.png' });

assert.ok(out.arch, 'arch landmark missing');
assert.equal(out.arch.sign, 'NEON HARBOR');
assert.ok(out.nova, 'nova landmark missing');
assert.equal(out.nova.sign, 'NOVA');
assert.equal(out.archObj, true, 'arch structure not in scene');
assert.equal(out.archSign, true, 'arch sign not in scene');
assert.equal(out.novaObj, true, 'nova structure not in scene');
assert.equal(out.novaSign, true, 'nova sign not in scene');
assert.ok(out.calls <= 120, 'draw calls too high: ' + out.calls);
assert.equal(errs.length, 0, 'page errors: ' + errs.join(' | '));
console.log(JSON.stringify({ ...out, errors: errs }, null, 2));
console.log('ok');
await browser.close();
