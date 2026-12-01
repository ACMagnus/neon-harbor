import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: 'new',
  args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--window-size=1280,800']
});
const errors = [];
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
page.on('pageerror', e => errors.push(e.message));
await page.goto('file:///home/user/Doubao/chats/38450328460759042/neon-harbor/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 250));

const before = await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(true); N.step(.2);
  N.spawnVehicle('sedan', 4, 38, 0); N.teleport(4, 38, false); N.enterNearest(); N.setKeys({ KeyW: true }); N.step(.5); N.setKeys({});
  N.step(.05);
  return { speed: +N.player.inCar.speed.toFixed(2), carType: N.player.inCar.type };
});
assert.ok(before.carType, 'should be in a car');
assert.ok(Math.abs(before.speed) > 2, 'test car should be moving');

await page.keyboard.press('Tab');
await new Promise(r => setTimeout(r, 250));
const opened = await page.evaluate(() => {
  const N = window.__NH;
  const cv = document.getElementById('mapCanvas');
  const g = cv.getContext('2d');
  const data = g.getImageData(0, 0, cv.width, cv.height).data;
  let colored = 0;
  for (let i = 3; i < data.length; i += 40) if (data[i] > 0) colored++;
  const r = cv.getBoundingClientRect();
  return {
    open: N.mapOpen, panel: !document.getElementById('mapPanel').hidden,
    size: [cv.width, cv.height], colored,
    district: document.getElementById('mapDistrict').textContent,
    coords: document.getElementById('mapCoords').textContent,
    mapRect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
  };
});
assert.equal(opened.open, true);
assert.equal(opened.panel, true);
assert.deepEqual(opened.size, [900, 900]);
assert.ok(opened.colored > 1000, 'map canvas should contain a drawn city, got ' + opened.colored);
assert.match(opened.district, /中区|DOWNTOWN/);
assert.match(opened.coords, /^X /);
assert.ok(opened.mapRect.w >= 400 && opened.mapRect.h >= 400, 'map should be large on desktop');

const frozen = await page.evaluate(() => {
  const N = window.__NH;
  const s0 = N.player.inCar.speed;
  N.step(1.2);
  return { s0: +s0.toFixed(3), s1: +N.player.inCar.speed.toFixed(3) };
});
assert.ok(Math.abs(frozen.s0 - frozen.s1) < .01, 'world should pause while map is open');
await page.screenshot({ path: 'shots/map.png' });

await page.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 100));
const closed = await page.evaluate(() => ({ open: window.__NH.mapOpen, hidden: document.getElementById('mapPanel').hidden }));
assert.equal(closed.open, false);
assert.equal(closed.hidden, true);

await page.click('#radarWrap');
await new Promise(r => setTimeout(r, 150));
const reopened = await page.evaluate(() => ({ open: window.__NH.mapOpen, panel: !document.getElementById('mapPanel').hidden }));
assert.equal(reopened.open, true);
assert.equal(reopened.panel, true);
await page.click('#mapClose');
await new Promise(r => setTimeout(r, 100));
assert.equal(await page.evaluate(() => window.__NH.mapOpen), false);

// Active mission should draw its amber marker without breaking the map.
const missionMap = await page.evaluate(() => {
  const N = window.__NH;
  N.setMissionsDone(0); N.startMission();
  const m = N.mission;
  N.openMap();
  return { open: N.mapOpen, hasMission: !!m, marker: !!(m && m.marker), title: m && m.title };
});
assert.equal(missionMap.open, true);
assert.equal(missionMap.hasMission, true);
assert.equal(missionMap.marker, true);
await page.evaluate(() => { window.__NH.closeMap(); window.__NH.failMission(); });

// Mobile: tap the radar, verify the map fits the viewport and closes.
const mobile = await browser.newPage();
await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
mobile.on('pageerror', e => errors.push('mobile: ' + e.message));
await mobile.goto('file:///home/user/Doubao/chats/38450328460759042/neon-harbor/index.html', { waitUntil: 'load', timeout: 120000 });
await mobile.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await mobile.click('#startBtn');
await new Promise(r => setTimeout(r, 200));
await mobile.evaluate(() => { const N = window.__NH; N.autoStep(true); N.step(.2); });
await mobile.click('#radarWrap');
await new Promise(r => setTimeout(r, 200));
const mobileMap = await mobile.evaluate(() => {
  const panel = document.getElementById('mapPanel'), cv = document.getElementById('mapCanvas');
  const card = document.querySelector('.map-card').getBoundingClientRect();
  const r = cv.getBoundingClientRect();
  return {
    open: window.__NH.mapOpen, panel: !panel.hidden,
    card: { x: Math.round(card.x), y: Math.round(card.y), w: Math.round(card.width), h: Math.round(card.height) },
    map: { w: Math.round(r.width), h: Math.round(r.height) },
    closeVisible: !!document.getElementById('mapClose').offsetParent,
    frozen: +window.__NH.player.pos.x.toFixed(2)
  };
});
assert.equal(mobileMap.open, true);
assert.equal(mobileMap.panel, true);
assert.ok(mobileMap.card.x >= 0 && mobileMap.card.y >= 0, 'mobile map card should fit viewport');
assert.ok(mobileMap.card.x + mobileMap.card.w <= 390, 'mobile map card width overflow');
assert.ok(mobileMap.card.y + mobileMap.card.h <= 844, 'mobile map card height overflow');
assert.ok(mobileMap.map.w >= 280, 'mobile map should be readable');
assert.equal(mobileMap.closeVisible, true);
await mobile.screenshot({ path: 'shots/map-mobile.png' });
await mobile.click('#mapClose');
await new Promise(r => setTimeout(r, 100));
assert.equal(await mobile.evaluate(() => window.__NH.mapOpen), false);

console.log(JSON.stringify({ before, opened, frozen, closed, reopened, missionMap, mobileMap, errors }, null, 2));
assert.deepEqual(errors, []);
await browser.close();
