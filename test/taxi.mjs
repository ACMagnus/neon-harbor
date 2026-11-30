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
  N.autoStep(true); N.player.cash = 420; N.setMissionsDone(4);
  // 避免随机拾取物落在任务点，污染现金断言
  N.pickups.forEach(p => { p.active = false; p.timer = 9999; });
  N.startMission(); N.step(.1);
  const started = { type: N.mission?.type, reward: N.mission?.reward, marker: N.mission?.marker && { x: N.mission.marker.x, z: N.mission.marker.z }, title: document.getElementById('missionTitle').textContent, ped: !!N.taxiPed };
  N.teleport(4, 37, true); N.step(.2);
  N.teleport(started.marker.x, started.marker.z, true); N.step(.2);
  const picked = { stage: N.mission?.stage, marker: N.mission?.marker && { x: N.mission.marker.x, z: N.mission.marker.z }, desc: N.mission?.desc, toast: document.getElementById('toast').textContent, ped: !!N.taxiPed };
  N.mission.timer = N.mission.limit; // make the time bonus deterministic
  N.teleport(picked.marker.x, picked.marker.z, true); N.step(.2);
  return { started, picked, done: { mission: N.mission, cash: N.player.cash, streak: N.missionStreak, ped: !!N.taxiPed, hud: document.getElementById('mission').hidden, cashText: document.getElementById('cashText').textContent, toast: document.getElementById('toast').textContent } };
});

assert.equal(out.started.type, 'taxi', 'taxi mission did not start');
assert.equal(out.started.reward, 900, 'taxi reward');
assert.equal(out.started.title, '夜班出租', 'taxi HUD title');
assert.equal(out.started.ped, true, 'taxi passenger not spawned');
assert.equal(out.picked.stage, 1, 'taxi pickup did not advance');
assert.equal(out.picked.desc, '把乘客送到绿色标记', 'taxi pickup desc');
assert.equal(out.picked.toast, '乘客上车 · 送到绿色标记', 'taxi pickup toast');
assert.equal(out.picked.ped, false, 'taxi passenger not removed after pickup');
assert.equal(out.done.mission, null, 'taxi mission did not complete');
assert.equal(out.done.ped, false, 'taxi passenger leaked after completion');
assert.equal(out.done.hud, true, 'mission HUD still visible after taxi');
assert.ok(out.done.cash >= 420 + 900 + 250 && out.done.cash <= 420 + 900 + 270, 'taxi cash/bonus out of range: ' + out.done.cash);
assert.equal(out.done.cashText, out.done.cash.toLocaleString('en-US'), 'cash HUD mismatch');
assert.ok(out.done.toast.startsWith('乘客已送达 · 任务完成'), 'taxi dropoff toast missing: ' + out.done.toast);
assert.equal(errs.length, 0, 'page errors: ' + errs.join(' | '));
console.log(JSON.stringify(out, null, 2));
console.log('ok');
await browser.close();
