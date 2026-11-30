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

const result = await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(true);
  N.player.cash = 1000; N.setMissionsDone(0); N.startMission();
  const m1 = N.mission && { reward: N.mission.reward, timer: N.mission.timer, limit: N.mission.limit };
  N.completeMission(); N.step(.05);
  const first = { cash: N.player.cash, streak: N.missionStreak, hud: document.getElementById('cashText').textContent, m1 };

  N.setMissionsDone(1); N.startMission();
  const m2 = N.mission && { reward: N.mission.reward, timer: N.mission.timer, limit: N.mission.limit };
  N.completeMission(); N.step(.05);
  const second = { cash: N.player.cash, streak: N.missionStreak, hud: document.getElementById('cashText').textContent, m2 };

  N.setMissionsDone(2); N.startMission(); N.step(.05);
  const kicker = document.getElementById('missionKicker').textContent;
  const beforeFail = N.player.cash;
  N.failMission(); N.step(.05);
  const third = { cash: N.player.cash, beforeFail, streak: N.missionStreak, hud: document.getElementById('cashText').textContent, kicker };
  return { first, second, third };
});

const bonus = m => Math.round(m.reward * .3 * Math.min(1, Math.max(0, m.timer / m.limit)));
assert.equal(result.first.m1.reward, 800, 'first mission reward');
assert.equal(result.first.cash, 1000 + 800 + bonus(result.first.m1), 'first mission cash');
assert.equal(result.first.streak, 1, 'first streak');
assert.equal(result.second.m2.reward, 1200, 'second mission reward');
assert.equal(result.second.cash, result.first.cash + 1200 + bonus(result.second.m2) + 120, 'second mission cash + 10% chain');
assert.equal(result.second.streak, 2, 'second streak');
assert.match(result.third.kicker, /连击 x2/, 'mission HUD missing streak');
assert.equal(result.third.beforeFail, result.second.cash, 'cash changed before fail');
assert.equal(result.third.cash, result.second.cash - 120, 'failure fee');
assert.equal(result.third.streak, 0, 'failure should reset streak');
assert.equal(result.third.hud, result.third.cash.toLocaleString('en-US'), 'cash HUD mismatch');
assert.equal(errs.length, 0, 'page errors: ' + errs.join(' | '));
console.log(JSON.stringify(result, null, 2));
console.log('ok');
await browser.close();
