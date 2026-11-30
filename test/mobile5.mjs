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
await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(false);
  N.teleport(0, 24, false);
  N.look(0, .32, 7.2);
  N.setWanted(0);
  N.player.hp = 100;
});
const start = await page.evaluate(() => ({ yaw: +__NH.camYaw.toFixed(3), pitch: +__NH.camPitch.toFixed(3), cam: __NH.camera.position.toArray().map(v => +v.toFixed(2)), mobile: { ...__NH.mobile } }));

// Real touch drag on the right side of the canvas, not synthetic PointerEvent.
const drag = await page.touchscreen.touchStart(300, 300);
await new Promise(r => setTimeout(r, 60));
const during = await page.evaluate(() => ({ lookId: __NH.mobile.lookId, yaw: +__NH.camYaw.toFixed(3) }));
await drag.move(340, 320);
await new Promise(r => setTimeout(r, 40));
await drag.move(380, 335);
await new Promise(r => setTimeout(r, 40));
await drag.end();
const afterDrag = await page.evaluate(() => ({ yaw: +__NH.camYaw.toFixed(3), pitch: +__NH.camPitch.toFixed(3), lookId: __NH.mobile.lookId }));
await page.evaluate(() => __NH.step(.25));
const camAfter = await page.evaluate(() => __NH.camera.position.toArray().map(v => +v.toFixed(2)));
const camDelta = +Math.hypot(camAfter[0]-start.cam[0], camAfter[2]-start.cam[2]).toFixed(2);
assert.notEqual(during.lookId, null, 'touch look did not start');
assert.ok(afterDrag.yaw < start.yaw - .2, 'touch look did not rotate camera yaw');
assert.ok(afterDrag.pitch > start.pitch + .05, 'touch look did not change camera pitch');
assert.equal(afterDrag.lookId, null, 'touch look did not release');
assert.ok(camDelta > 1, 'camera position did not move after look');
console.log('look', { start: start.yaw, during, afterDrag, camDelta });

// Left third is reserved for movement stick; a drag there must not rotate the camera.
const left = await page.touchscreen.touchStart(50, 300);
await left.move(90, 320);
await left.end();
const afterLeft = await page.evaluate(() => ({ yaw: +__NH.camYaw.toFixed(3), lookId: __NH.mobile.lookId }));
assert.equal(afterLeft.lookId, null, 'left-side drag captured look pointer');
assert.equal(afterLeft.yaw, afterDrag.yaw, 'left-side drag rotated camera');
console.log('look-left-ignored', afterLeft);

// Real touch hold on the fire button; step manual frames while held.
await page.evaluate(() => { __NH.setWanted(0); __NH.player.hp = 100; });
const fireRect = await page.$eval('[data-touch="shoot"]', el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width/2, y: r.y + r.height/2, w: r.width, h: r.height }; });
const shots0 = await page.evaluate(() => __NH.shotCount);
const fire = await page.touchscreen.touchStart(fireRect.x, fireRect.y);
await new Promise(r => setTimeout(r, 60));
const held = await page.evaluate(() => ({ shooting: __NH.mobile.shooting, shots: __NH.shotCount }));
await page.evaluate(() => __NH.step(.34));
const shots1 = await page.evaluate(() => __NH.shotCount);
await fire.end();
await new Promise(r => setTimeout(r, 60));
await page.evaluate(() => __NH.step(.30));
const shots2 = await page.evaluate(() => ({ shots: __NH.shotCount, shooting: __NH.mobile.shooting }));
assert.equal(held.shooting, true, 'fire button did not set shooting');
assert.ok(shots1 >= shots0 + 2 && shots1 <= shots0 + 3, 'fire cadence wrong (expected 2-3 shots in .34s, got ' + (shots1 - shots0) + ')');
assert.equal(shots2.shooting, false, 'fire button did not release shooting');
assert.equal(shots2.shots, shots1, 'shots continued after release');
console.log('shoot', { button: fireRect, before: shots0, held, during: shots1, after: shots2 });

// Tap enter/exit with real touch, after teleporting next to a parked car.
const car = await page.evaluate(() => {
  const c = __NH.parked.find(c => !c.isCop);
  return c ? { x: +c.pos.x.toFixed(2), z: +c.pos.z.toFixed(2) } : null;
});
if (!car) throw new Error('no parked car found');
await page.evaluate(({x,z}) => { __NH.player.inCar && __NH.player.inCar.speed === 0; __NH.teleport(x + 2.0, z, false); }, car);
const beforeEnter = await page.evaluate(() => ({ inCar: !!__NH.player.inCar, gas: getComputedStyle(document.querySelector('[data-touch="gas"]')).display, enterText: document.querySelector('[data-touch="enter"] span').textContent }));
await page.tap('[data-touch="enter"]');
await new Promise(r => setTimeout(r, 120));
const afterEnter = await page.evaluate(() => ({ inCar: !!__NH.player.inCar, driving: document.body.classList.contains('driving'), gas: getComputedStyle(document.querySelector('[data-touch="gas"]')).display, enterText: document.querySelector('[data-touch="enter"] span').textContent }));
await page.evaluate(() => { if (__NH.player.inCar) __NH.player.inCar.speed = 0; });
await page.tap('[data-touch="enter"]');
await new Promise(r => setTimeout(r, 120));
const afterExit = await page.evaluate(() => ({ inCar: !!__NH.player.inCar, driving: document.body.classList.contains('driving'), gas: getComputedStyle(document.querySelector('[data-touch="gas"]')).display, enterText: document.querySelector('[data-touch="enter"] span').textContent }));
assert.equal(beforeEnter.inCar, false, 'should start on foot');
assert.equal(afterEnter.inCar, true, 'tap enter did not enter car');
assert.equal(afterEnter.driving, true, 'driving class missing after enter');
assert.equal(afterEnter.gas, 'flex', 'gas button hidden in car');
assert.equal(afterEnter.enterText, '下车', 'enter label not updated');
assert.equal(afterExit.inCar, false, 'tap enter did not exit car');
assert.equal(afterExit.driving, false, 'driving class stuck after exit');
assert.equal(afterExit.gas, 'none', 'gas button visible on foot');
assert.equal(afterExit.enterText, '上车', 'exit label not updated');
console.log('enter', { car, beforeEnter, afterEnter, afterExit });

// Landscape layout sanity: all touch controls inside viewport, no stick/button collision.
await page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await new Promise(r => setTimeout(r, 250));
const layout = await page.evaluate(() => {
  const box = sel => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: +r.x.toFixed(0), y: +r.y.toFixed(0), w: +r.width.toFixed(0), h: +r.height.toFixed(0), right: +r.right.toFixed(0), bottom: +r.bottom.toFixed(0) }; };
  const stick = box('.stick'), enter = box('[data-touch="enter"]'), shoot = box('[data-touch="shoot"]');
  return { vw: innerWidth, vh: innerHeight, touchHidden: document.getElementById('touch').hidden, stick, enter, shoot, stickShootGap: +(enter.x - (stick.x + stick.w)).toFixed(0) };
});
assert.equal(layout.touchHidden, false, 'touch layer hidden in landscape');
for (const [name, b] of Object.entries({ stick: layout.stick, enter: layout.enter, shoot: layout.shoot })) {
  assert.ok(b.x >= 0 && b.y >= 0 && b.right <= layout.vw && b.bottom <= layout.vh, name + ' out of viewport');
}
assert.ok(layout.enter.x > layout.stick.right, 'touch buttons overlap stick');
assert.equal(errs.length, 0, 'page errors: ' + errs.join(' | '));
console.log('landscape', layout);
console.log('errors', errs, 'ok');
await browser.close();
