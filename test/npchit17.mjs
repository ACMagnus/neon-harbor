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

const result = await page.evaluate(() => {
  const N = window.__NH; N.autoStep(false);
  N.peds.forEach(p => { p.down = true; p.aggro = 0; p.stun = 0; });
  N.player.hp = 100; N.player.armor = 0; N.player.wanted = 0; N.player.dead = false;
  N.teleport(0, 24, false); N.step(.2);

  const armed = N.spawnPedAt(4.2, 24, 'armed');
  armed.aggro = 10; armed.cool = 0;
  const start = { x: armed.pos.x, z: armed.pos.z, hp: N.player.hp };
  const firstHit = N.damagePed(armed, 34);
  const stun = armed.stun, dir = armed.dodgeDir;
  N.step(.2);
  const barEl = document.getElementById('enemyHp');
  const bar = {
    hidden: barEl.hidden,
    name: document.getElementById('enemyHpName').textContent,
    fill: document.getElementById('enemyHpFill').style.width,
    left: barEl.style.left,
    top: barEl.style.top
  };
  const during = { x: armed.pos.x, z: armed.pos.z, hp: N.player.hp, stun: armed.stun };
  N.step(.35);
  const after = { x: armed.pos.x, z: armed.pos.z, stun: armed.stun, hp: armed.hp };

  const brawler = N.spawnPedAt(0, 28, 'brawler');
  brawler.aggro = 10; brawler.cool = 0;
  const bStart = { x: brawler.pos.x, z: brawler.pos.z };
  N.damagePed(brawler, 34);
  const bStun = brawler.stun;
  N.step(.25);
  const bAfter = { x: brawler.pos.x, z: brawler.pos.z, stun: brawler.stun, hp: brawler.hp };

  // H18: the enemy bar must disappear on its own after the 3 second timer,
  // without relying on the target dying or the player opening a panel.
  N.peds.forEach(p => { if (!p.down) { p.aggro = 0; p.cool = 999; } });
  N.player.hp = 100; N.player.dead = false;
  const timerTarget = N.spawnPedAt(2, 30, 'armed');
  N.damagePed(timerTarget, 34); N.step(.05);
  const autoBarVisible = !barEl.hidden;
  N.step(3.2);
  const autoBarHidden = barEl.hidden;

  return {
    h17: window.__H17,
    stats: N.hitReact,
    armed: {
      firstHit, stun, dir, hp: after.hp,
      movedDuring: +Math.hypot(during.x - start.x, during.z - start.z).toFixed(3),
      movedTotal: +Math.hypot(after.x - start.x, after.z - start.z).toFixed(3),
      hpLossDuring: +(start.hp - during.hp).toFixed(2),
      stunAfter: armed.stun
    },
    bar,
    autoBar: { visible: autoBarVisible, hiddenAfter3s: autoBarHidden },
    brawler: { bStun, hp: bAfter.hp, moved: +Math.hypot(bAfter.x - bStart.x, bAfter.z - bStart.z).toFixed(3), stunAfter: brawler.stun }
  };
});

assert.ok(result.h17.stunMin >= .25 && result.h17.stunMax <= .45, 'H17 stun window missing');
assert.equal(result.armed.firstHit, false, '34 damage should leave armed ped alive');
assert.ok(result.armed.stun >= .24 && result.armed.stun <= .46, 'armed ped did not enter hitstun');
assert.ok(Math.abs(result.armed.dir) === 1, 'dodge direction missing');
assert.ok(result.armed.movedDuring > .35, 'armed ped did not sidestep while stunned');
assert.ok(result.armed.movedDuring < 1.2, 'armed ped sidestepped too far');
assert.equal(result.armed.hpLossDuring, 0, 'stunned armed ped fired during hitstun');
assert.equal(result.bar.hidden, false, 'enemy HP bar should be visible after a hit');
assert.match(result.bar.name, /ARMED 76\/110/, 'enemy HP bar has wrong label');
assert.ok(Math.abs(parseFloat(result.bar.fill) - 69.1) < .4, 'enemy HP bar fill is wrong');
assert.match(result.bar.left, /px$/, 'enemy HP bar not projected to screen');
assert.ok(result.stats.stuns >= 2, 'stun counters not incrementing');
assert.ok(result.armed.hp > 0, 'armed ped should still have HP after one hit');
assert.equal(result.autoBar.visible, true, 'enemy HP bar not visible before auto-hide test');
assert.equal(result.autoBar.hiddenAfter3s, true, 'enemy HP bar did not auto-hide after 3s');
assert.ok(result.brawler.bStun >= .24 && result.brawler.bStun <= .46, 'brawler did not enter hitstun');
assert.ok(result.brawler.moved > .3, 'brawler did not sidestep');
assert.deepEqual(errors, []);

const mobile = await browser.newPage();
await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const mErrors = []; mobile.on('pageerror', e => mErrors.push(e.message));
await mobile.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'load', timeout: 120000 });
await mobile.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await mobile.click('#startBtn');
await new Promise(r => setTimeout(r, 400));
const mBar = await mobile.evaluate(() => {
  const N = window.__NH; N.autoStep(false);
  N.peds.forEach(p => { p.down = true; p.aggro = 0; p.stun = 0; });
  N.teleport(0, 24, false); N.look(-Math.PI / 2, .2, 6.2); N.step(.2);
  const p = N.spawnPedAt(4.2, 24, 'armed');
  N.damagePed(p, 34); N.step(.2);
  const el = document.getElementById('enemyHp'), r = el.getBoundingClientRect();
  return {
    hidden: el.hidden, name: document.getElementById('enemyHpName').textContent,
    fill: document.getElementById('enemyHpFill').style.width,
    rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
  };
});
assert.equal(mBar.hidden, false, 'mobile enemy HP bar hidden');
assert.match(mBar.name, /ARMED 76\/110/);
assert.ok(Math.abs(parseFloat(mBar.fill) - 69.1) < .4);
assert.ok(mBar.rect.x >= 0 && mBar.rect.y >= 0 && mBar.rect.x + mBar.rect.w <= 390 && mBar.rect.y + mBar.rect.h <= 844, 'mobile enemy HP bar outside viewport');
assert.deepEqual(mErrors, []);
console.log(JSON.stringify({ ...result, errors, mBar, mErrors }, null, 2));
console.log('ok');
await browser.close();
