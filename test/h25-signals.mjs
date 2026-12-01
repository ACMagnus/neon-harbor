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
await new Promise(r => setTimeout(r, 300));

const boot = await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(true);
  const m = N.scene.getObjectByName('traffic-signal-lenses');
  return {
    h25: window.__H25,
    heads: N.signals.heads,
    lenses: N.signals.lenses,
    clock: N.signals.clock,
    state42: N.signals.stateAt(4, 2),
    lensMesh: m ? { count: m.count, hasColor: !!m.instanceColor } : null
  };
});
assert.equal(boot.heads, 50, 'desktop should have 25 intersections x 2 heads');
assert.equal(boot.lenses, 150, 'desktop should have 150 lamp instances');
assert.ok(boot.lensMesh && boot.lensMesh.count === 150 && boot.lensMesh.hasColor);
assert.equal(boot.state42.x, 'red', 'even junction should start cross traffic red');
assert.equal(boot.state42.z, 'green', 'even junction should start north-south green');

const behavior = await page.evaluate(() => {
  const N = window.__NH;
  N.signals.clearTraffic();
  N.signals.setClock(0);
  N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; });
  const car = N.signals.setTraffic(3, 2, 0); // eastbound toward junction (4,2)
  N.step(16);
  const stopped = {
    x: +car.pos.x.toFixed(2), z: +car.pos.z.toFixed(2), speed: +car.speed.toFixed(2),
    sigHold: !!car.sigHold, state: N.signals.stateAt(4, 2), clock: N.signals.clock
  };
  // Stand on the north-south road east of the cross-street head, looking west:
  // the camera sees the front of the x-axis lens instead of its back.
  N.teleport(84, -94.7, false); N.look(Math.PI / 2, .02, 6); N.step(1.2);
  return { stopped };
});
assert.ok(behavior.stopped.x > 69 && behavior.stopped.x < 76, 'car should stop before junction: ' + behavior.stopped.x);
assert.ok(behavior.stopped.speed < 1.2, 'car speed should be near zero at red: ' + behavior.stopped.speed);
assert.equal(behavior.stopped.sigHold, true);
assert.equal(behavior.stopped.state.x, 'red');
await page.screenshot({ path: 'shots/h25-signal-red.png' });
assert.ok(fs.statSync('shots/h25-signal-red.png').size > 20000);

const released = await page.evaluate(() => {
  const N = window.__NH;
  const car = N.traffic[0];
  N.signals.setClock(18); // cross traffic green
  N.step(2.2);
  return {
    x: +car.pos.x.toFixed(2), z: +car.pos.z.toFixed(2), speed: +car.speed.toFixed(2),
    sigHold: !!car.sigHold, state: N.signals.stateAt(4, 2), clock: N.signals.clock
  };
});
assert.ok(released.x > 78, 'car should move after green: ' + released.x);
assert.ok(released.speed > 3, 'car should accelerate after green: ' + released.speed);
assert.equal(released.sigHold, false);
assert.equal(released.state.x, 'green');
await page.evaluate(() => { window.__NH.step(.2); });
await page.screenshot({ path: 'shots/h25-signal-green.png' });

// The phone build must keep the same 3x3 signalized downtown, but only 18
// heads / 54 lamps, and must not add a draw call for the animated lenses.
const mobile = await browser.newPage();
await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const mErrors = []; mobile.on('pageerror', e => mErrors.push(e.message));
await mobile.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await mobile.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await mobile.click('#startBtn');
await new Promise(r => setTimeout(r, 300));
const m = await mobile.evaluate(() => {
  const N = window.__NH;
  N.autoStep(true); N.teleport(0, 24, false); N.look(0, .34, 8.8); N.step(1);
  const r = N.renderer.info.render;
  return { h25: window.__H25, heads: N.signals.heads, lenses: N.signals.lenses, calls: r.calls, triangles: r.triangles, traffic: N.traffic.length, state: N.signals.stateAt(3, 3) };
});
assert.equal(m.heads, 18, 'mobile should keep 9 junctions x 2 heads');
assert.equal(m.lenses, 54, 'mobile should keep 54 lamp instances');
assert.ok(m.triangles <= 71000, 'mobile triangles: ' + m.triangles);
assert.deepEqual(errors, []);
assert.deepEqual(mErrors, []);
await mobile.screenshot({ path: 'shots/h25-mobile-signal.png' });

console.log(JSON.stringify({ boot, behavior, released, mobile: m, errors, mErrors }, null, 2));
console.log('h25 ok');
await browser.close();
