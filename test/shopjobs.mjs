import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';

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
await new Promise(r => setTimeout(r, 450));

const stats = await page.evaluate(() => {
  const N = window.__NH; N.autoStep(false);
  return { h16: window.__H16, jobs: N.shopJobs };
});
assert.equal(stats.h16.jobs, 2, 'expected two shop jobs');
assert.equal(stats.h16.boards, 2, 'expected two job boards');
assert.equal(stats.jobs.list.length, 2);
assert.ok(stats.h16.jobTriangles > 20, 'job board geometry missing');

// 24H MART job board: prompt, E starts the stock shift.
await page.evaluate(() => { const N = window.__NH; N.teleport(-19.9, 12.35, false); N.look(Math.PI / 2, .24, 6); N.step(.15); });
const board = await page.evaluate(() => ({
  near: window.__NH.nearJobBoard()?.id || null,
  prompt: document.getElementById('prompt').textContent.trim(),
  label: document.getElementById('touchMarket').querySelector('span').textContent
}));
assert.equal(board.near, 'mart');
assert.match(board.prompt, /接兼职/);
assert.equal(board.label, '接单');
await page.screenshot({ path: 'shots/h16-job-board-mart.png' });
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.12));
let job = await page.evaluate(() => {
  const m = window.__NH.mission;
  return { type: m?.type, job: m?.job, pi: m?.pi, desc: m?.desc, kicker: document.getElementById('missionKicker').textContent, timer: m?.timer, cash: window.__NH.player.cash };
});
assert.equal(job.type, 'shopStock');
assert.equal(job.job, 'mart');
assert.equal(job.pi, 0);
assert.match(job.kicker, /SIDE JOB · MART/);

const beforeMart = job.cash;
for (const [x, z] of [[-36.2, 12.2], [-36.2, 18], [-36.2, 23.8]]) {
  await page.evaluate(([x, z]) => { const N = window.__NH; N.teleport(x, z, false); N.step(.12); }, [x, z]);
}
const martDone = await page.evaluate(() => ({
  mission: window.__NH.mission,
  cash: window.__NH.player.cash,
  toast: document.getElementById('toast').textContent,
  hidden: document.getElementById('mission').hidden
}));
assert.equal(martDone.mission, null, 'mart shift did not complete');
assert.ok(martDone.cash > beforeMart, 'mart shift did not pay');
assert.match(martDone.toast, /兼职完成 · 便利店补货/);
assert.equal(martDone.hidden, true);

// Cooldown: board remains readable, but E is blocked and the UI says how long.
await page.evaluate(() => { const N = window.__NH; N.teleport(-19.9, 12.35, false); N.step(.15); });
const cooldown = await page.evaluate(() => {
  const N = window.__NH;
  return {
    near: N.nearJobBoard()?.id || null,
    prompt: document.getElementById('prompt').textContent.trim(),
    label: document.getElementById('touchMarket').querySelector('span').textContent,
    started: N.startShopJob(),
    mission: N.mission
  };
});
assert.equal(cooldown.near, 'mart');
assert.match(cooldown.prompt, /冷却/);
assert.equal(cooldown.label, '冷却');
assert.equal(cooldown.started, false, 'cooldown should block a second shift');
assert.equal(cooldown.mission, null);

// Noodle job: pick up at the counter, then deliver to the green road marker.
await page.evaluate(() => { const N = window.__NH; N.setMissionsDone(0); N.teleport(-19.9, 69.35, false); N.step(.15); });
const noodleBoard = await page.evaluate(() => ({ near: window.__NH.nearJobBoard()?.id || null, prompt: document.getElementById('prompt').textContent.trim() }));
assert.equal(noodleBoard.near, 'noodle');
assert.match(noodleBoard.prompt, /面馆外卖/);
await page.keyboard.press('KeyE');
await page.evaluate(() => window.__NH.step(.12));
job = await page.evaluate(() => { const m = window.__NH.mission; return { type: m?.type, stage: m?.stage, marker: m?.marker ? { x: +m.marker.x.toFixed(1), z: +m.marker.z.toFixed(1) } : null }; });
assert.equal(job.type, 'shopDelivery');
assert.equal(job.stage, 0);
assert.ok(job.marker.x < -25 && Math.abs(job.marker.z - 64.5) < 1, 'pickup marker wrong');
await page.evaluate(() => { const N = window.__NH; N.teleport(-31, 64.5, false); N.step(.15); });
const picked = await page.evaluate(() => {
  const m = window.__NH.mission;
  return { stage: m?.stage, desc: m?.desc, marker: m?.marker ? { x: +m.marker.x.toFixed(1), z: +m.marker.z.toFixed(1) } : null, dest: m?.dest ? { x: +m.dest.x.toFixed(1), z: +m.dest.z.toFixed(1) } : null, toast: document.getElementById('toast').textContent };
});
assert.equal(picked.stage, 1, 'pickup did not advance');
assert.match(picked.desc, /热汤面/);
assert.match(picked.toast, /取餐/);
// Distance is measured from the pickup counter, not from world origin:
// a legal 45-95m road drop can still sit near (0,0).
assert.ok(picked.dest && Math.hypot(picked.dest.x + 31, picked.dest.z - 64.5) > 30, 'delivery dest too close');
const beforeNoodle = await page.evaluate(() => window.__NH.player.cash);
await page.evaluate(({ x, z }) => { const N = window.__NH; N.teleport(x, z, false); N.step(.15); }, picked.dest);
const noodleDone = await page.evaluate(() => ({ mission: window.__NH.mission, cash: window.__NH.player.cash, toast: document.getElementById('toast').textContent }));
assert.equal(noodleDone.mission, null, 'noodle delivery did not complete');
assert.ok(noodleDone.cash > beforeNoodle, 'noodle delivery did not pay');
assert.match(noodleDone.toast, /兼职完成 · 面馆外卖/);

// Mobile: same touch button shows 接单 and starts the mart shift.
const mobile = await browser.newPage();
await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const mErrors = []; mobile.on('pageerror', e => mErrors.push(e.message));
await mobile.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await mobile.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await mobile.click('#startBtn');
await new Promise(r => setTimeout(r, 400));
await mobile.evaluate(() => { const N = window.__NH; N.teleport(-19.9, 12.35, false); N.step(.2); });
const mBoard = await mobile.evaluate(() => {
  const b = document.getElementById('touchMarket'), r = b.getBoundingClientRect();
  return { display: getComputedStyle(b).display, label: b.querySelector('span').textContent, w: Math.round(r.width), h: Math.round(r.height), near: window.__NH.nearJobBoard()?.id || null };
});
assert.equal(mBoard.near, 'mart');
assert.equal(mBoard.display, 'flex');
assert.equal(mBoard.label, '接单');
assert.ok(mBoard.w >= 48 && mBoard.h >= 48);
await mobile.click('#touchMarket');
await mobile.evaluate(() => window.__NH.step(.12));
const mStarted = await mobile.evaluate(() => ({ type: window.__NH.mission?.type, job: window.__NH.mission?.job }));
assert.equal(mStarted.type, 'shopStock');
assert.equal(mStarted.job, 'mart');

assert.deepEqual(mErrors, []);
assert.deepEqual(errors, []);
console.log(JSON.stringify({ stats, board, job, beforeMart, martDone, cooldown, noodleBoard, picked, noodleDone, mBoard, mStarted, errors }, null, 2));
console.log('ok');
await browser.close();
