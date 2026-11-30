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
  N.traffic.length = 0;
  const runs = {};
  const run = (type, z, label) => {
    N.spawnVehicle(type, 4.4, z, 0);
    N.teleport(4.4, z + 2.2);
    N.step(.08);
    const prompt = document.getElementById('prompt').textContent;
    N.enterNearest();
    N.step(.08);
    const started = { type: N.player.inCar?.type, hp: N.player.inCar?.hp, maxHp: N.player.inCar?.maxHp, prompt, name: document.getElementById('vname').textContent, vhpHidden: document.getElementById('vhp').hidden };
    N.player.inCar.speed = 0;
    N.setKeys({ KeyW: true }); N.step(2); N.setKeys({}); N.step(.05);
    const car = N.player.inCar;
    const driven = { speed: +car.speed.toFixed(2), kmh: Math.round(car.speed * 3.6), hp: car.hp, name: document.getElementById('vname').textContent, vhpWidth: document.getElementById('vhpFill').style.width };
    N.exitCar(); N.step(.08);
    runs[label] = { started, driven };
  };
  run('sedan', -220, 'sedan');
  run('sports', -210, 'sports');
  run('van', -200, 'van');

  // 撞毁当前车辆：应把玩家甩出车外、扣血、隐藏车辆 HUD。
  N.spawnVehicle('sports', 4.4, -180, 0);
  N.teleport(4.4, -178);
  N.step(.08); N.enterNearest(); N.step(.08);
  const hpBefore = N.player.hp;
  N.smashCar(999);
  N.step(.1);
  const wreck = { inCar: !!N.player.inCar, hpBefore, hpAfter: N.player.hp, toast: document.getElementById('toast').textContent, vhpHidden: document.getElementById('vhp').hidden };

  // 真实撞墙：车损应下降，玩家也应受伤，但不应出现 pageerror。
  const wall = N.solids.find(b => b.x0 > 8 && b.x0 < 24 && b.x1 - b.x0 > 10 && Math.abs((b.z0 + b.z1) / 2) < 210);
  N.spawnVehicle('sports', wall.x0 - 3.8, (wall.z0 + wall.z1) / 2, Math.PI / 2);
  N.teleport(wall.x0 - 1.8, (wall.z0 + wall.z1) / 2);
  N.step(.08); N.enterNearest(); N.step(.08);
  const beforeHit = { carHp: N.player.inCar.hp, playerHp: N.player.hp };
  N.player.inCar.pos.set(wall.x0 - 3.8, 0.02, (wall.z0 + wall.z1) / 2);
  N.player.inCar.heading = Math.PI / 2; N.player.inCar.speed = 26;
  N.step(.22);
  const afterHit = { carHp: N.player.inCar?.hp ?? 0, playerHp: N.player.hp, inCar: !!N.player.inCar };
  return { runs, wreck, hit: { wall: { x0: +wall.x0.toFixed(1), z: +((wall.z0 + wall.z1) / 2).toFixed(1) }, beforeHit, afterHit }, stats: N.vehicleStats };
});

assert.equal(out.runs.sedan.started.type, 'sedan');
assert.equal(out.runs.sedan.started.maxHp, 110, 'sedan max hp');
assert.equal(out.runs.sports.started.maxHp, 85, 'sports max hp');
assert.equal(out.runs.van.started.maxHp, 165, 'van max hp');
assert.ok(out.runs.sedan.started.prompt.includes('抢 轿车'), 'sedan carjack prompt missing: ' + out.runs.sedan.started.prompt);
assert.ok(out.runs.sports.started.prompt.includes('抢 跑车'), 'sports carjack prompt missing: ' + out.runs.sports.started.prompt);
assert.ok(out.runs.van.started.prompt.includes('抢 面包车'), 'van carjack prompt missing: ' + out.runs.van.started.prompt);
assert.ok(out.runs.sports.started.prompt.includes('187 km/h'), 'sports top speed prompt missing');
assert.ok(out.runs.sports.driven.speed > out.runs.sedan.driven.speed, 'sports not faster than sedan');
assert.ok(out.runs.sedan.driven.speed > out.runs.van.driven.speed, 'sedan not faster than van');
assert.ok(out.runs.sports.driven.speed > 34, 'sports acceleration too low: ' + out.runs.sports.driven.speed);
assert.ok(out.runs.van.driven.speed < 25, 'van acceleration too high: ' + out.runs.van.driven.speed);
assert.equal(out.runs.sports.started.name.includes('跑车'), true, 'vehicle HUD name missing');
assert.equal(out.runs.sports.started.vhpHidden, false, 'vehicle durability HUD hidden');
assert.equal(out.wreck.inCar, false, 'destroyed car did not eject player');
assert.ok(out.wreck.hpAfter < out.wreck.hpBefore, 'destroyed car did not hurt player');
assert.ok(out.wreck.toast.includes('车辆损毁'), 'wreck toast missing: ' + out.wreck.toast);
assert.equal(out.wreck.vhpHidden, true, 'vehicle HUD stayed visible after wreck');
assert.ok(out.hit.afterHit.carHp < out.hit.beforeHit.carHp, 'wall collision did not damage car');
assert.ok(out.hit.afterHit.playerHp < out.hit.beforeHit.playerHp, 'wall collision did not hurt player');
assert.equal(errs.length, 0, 'page errors: ' + errs.join(' | '));

console.log(JSON.stringify(out, null, 2));
console.log('ok');
await browser.close();
