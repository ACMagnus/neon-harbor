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
  const N = window.__NH;
  const get = name => N.scene.getObjectByName(name) || null;
  const tri = o => o ? (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 : 0;
  const glassReflect = get('shop-glass-reflect');
  const glass = get('shop-glass');
  const puddles = get('wet-road-puddles');
  const signMart = get('shop-sign-mart');
  const signs = { decision: !!get('shop-sign-3d'), neon: !!get('shop-neon') };
  const ys = [];
  if (puddles) {
    const m = new puddles.matrix.constructor();
    for (let i = puddles.count - 6; i < puddles.count; i++) {
      puddles.getMatrixAt(i, m);
      ys.push(+m.elements[13].toFixed(3));
    }
  }
  return {
    h18: window.__H18,
    signs,
    glassReflect: glassReflect ? {
      triangles: tri(glassReflect), hasMap: !!glassReflect.material.map,
      opacity: glassReflect.material.opacity, additive: glassReflect.material.blending === 2
    } : null,
    glass: glass ? { opacity: glass.material.opacity, emissiveMap: !!glass.material.emissiveMap } : null,
    puddles: puddles ? {
      count: puddles.count, hasMap: !!puddles.material.map, opacity: puddles.material.opacity,
      lastY: ys, hasInstanceColor: !!puddles.instanceColor,
      colorLength: puddles.instanceColor ? puddles.instanceColor.array.length : 0
    } : null,
    fascia: signMart && signMart.material.map ? { width: signMart.material.map.image.width, height: signMart.material.map.image.height } : null
  };
});

// H20 adds BARBER + HARDWARE: 161 more extruded bars and 4 more glass quads.
// The H18 draw-call promise still holds: every sign bar is merged into shop-neon.
assert.deepEqual(base.h18, {
  signLetters: 'MART+NOODLE+PHARMACY+PAWN+BARBER+HARDWARE', signBars: 420, signTriangles: 5040, fasciaTextures: 6,
  glassReflections: 12, glassReflectionTriangles: 24, puddleReflections: 6,
  puddleReflectionTriangles: 12, newDrawCalls: 1
});
assert.equal(base.signs.neon, true, 'sign letters should be merged into shop-neon');
assert.equal(base.signs.decision, false, 'H18 should not create a separate sign draw call');
assert.equal(base.glassReflect.triangles, 24, 'glass reflection triangles wrong');
assert.equal(base.glassReflect.hasMap, true, 'glass reflection texture missing');
assert.equal(base.glassReflect.additive, true, 'glass reflection should be additive');
assert.equal(base.glassReflect.opacity, .34, 'glass reflection opacity wrong');
assert.equal(base.glass.opacity, .13, 'base glass opacity changed');
assert.equal(base.glass.emissiveMap, false, 'base glass should not use the broken emissive overlay');
assert.equal(base.puddles.count, 40, 'desktop puddle instance count wrong');
assert.equal(base.puddles.hasMap, true, 'puddle soft map missing');
assert.equal(base.puddles.hasInstanceColor, true, 'puddle instance colors missing');
assert.equal(base.puddles.colorLength, 40 * 3, 'puddle instance color length wrong');
assert.equal(base.puddles.lastY.length, 6);
assert.ok(base.puddles.lastY.every(y => Math.abs(y - .292) < .002), 'shop puddle strip height wrong');
assert.deepEqual(base.fascia, { width: 512, height: 128 }, 'fascia texture size wrong');

async function frame(x, z, file, yaw = Math.PI / 2, pitch = .17, dist = 7.2) {
  await page.evaluate(({ x, z, yaw, pitch, dist }) => {
    const N = window.__NH;
    N.peds.forEach(p => { p.group.visible = false; p.aggro = 0; });
    N.teleport(x, z, false); N.look(yaw, pitch, dist); N.step(.45);
  }, { x, z, yaw, pitch, dist });
  await page.screenshot({ path: file });
}
await frame(-12.2, 18, 'shots/h18-mart.png');
await frame(-12.2, 64.5, 'shots/h18-noodle.png');
assert.ok(fs.statSync('shots/h18-before-mart.png').size > 20000, 'before mart screenshot missing');
assert.ok(fs.statSync('shots/h18-before-noodle.png').size > 20000, 'before noodle screenshot missing');
assert.ok(fs.statSync('shots/h18-mart.png').size > 20000, 'after mart screenshot missing');
assert.ok(fs.statSync('shots/h18-noodle.png').size > 20000, 'after noodle screenshot missing');

const mobile = await browser.newPage();
await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const mErrors = []; mobile.on('pageerror', e => mErrors.push(e.message));
await mobile.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await mobile.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await mobile.click('#startBtn');
await new Promise(r => setTimeout(r, 350));
const mBase = await mobile.evaluate(() => {
  const N = window.__NH;
  const p = N.scene.getObjectByName('wet-road-puddles');
  const g = N.scene.getObjectByName('shop-glass-reflect');
  N.peds.forEach(pp => { pp.group.visible = false; pp.aggro = 0; });
  N.teleport(-13.4, 18, false); N.look(Math.PI / 2, .27, 8.8); N.step(.45);
  const b = document.getElementById('touchMarket'), r = b.getBoundingClientRect();
  return {
    h18: window.__H18, puddles: p ? p.count : 0, glassReflect: !!g,
    button: { display: getComputedStyle(b).display, label: b.querySelector('span').textContent, w: Math.round(r.width), h: Math.round(r.height) }
  };
});
assert.equal(mBase.puddles, 24, 'mobile puddle instance count wrong');
assert.equal(mBase.glassReflect, true, 'mobile glass reflection missing');
assert.equal(mBase.button.display, 'flex', 'mobile enter button hidden');
assert.equal(mBase.button.label, '进入');
assert.ok(mBase.button.w >= 48 && mBase.button.h >= 48, 'mobile enter button too small');
await mobile.screenshot({ path: 'shots/h18-mobile-mart.png' });
assert.ok(fs.statSync('shots/h18-mobile-mart.png').size > 20000, 'mobile screenshot missing');
assert.deepEqual(errors, []);
assert.deepEqual(mErrors, []);
console.log(JSON.stringify({ base, mobile: mBase, errors, mErrors }, null, 2));
console.log('ok');
await browser.close();
