import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: 'new',
  args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--autoplay-policy=no-user-gesture-required','--window-size=1280,900']
});
const errors = [];
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
page.on('pageerror', e => errors.push(e.message));
await page.goto('file:///home/user/Doubao/chats/38450328460759042/neon-harbor/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 350));

const base = await page.evaluate(() => {
  const N = window.__NH;
  N.autoStep(true); N.step(.2);
  return {
    audio: N.audioState,
    chip: document.getElementById('soundLabel').textContent,
    panelHidden: document.getElementById('settings').hidden,
    stored: JSON.parse(localStorage.getItem('neonHarborAudioV1') || 'null')
  };
});
assert.equal(base.audio.ready, true, 'WebAudio should initialize');
assert.equal(base.audio.volume, 78);
assert.equal(base.audio.muted, false);
assert.ok(Math.abs(base.audio.masterGain - 0.2808) < 0.002, 'default master gain should be 0.2808, got ' + base.audio.masterGain);
assert.equal(base.chip, '78');
assert.equal(base.panelHidden, true);

// engine pitch rises with speed
const drive = await page.evaluate(() => {
  const N = window.__NH;
  N.spawnVehicle('sports', 4, 38, 0); N.teleport(4, 38, false); N.enterNearest();
  N.setKeys({ KeyW: true }); N.step(1.0); N.setKeys({});
  return { speed: +N.player.inCar.speed.toFixed(2), audio: N.audioState };
});
assert.ok(drive.speed > 10, 'car should accelerate');
assert.ok(drive.audio.engineGain > .03, 'engine gain should rise, got ' + drive.audio.engineGain);
assert.ok(drive.audio.engineFreq > 60, 'engine pitch should rise, got ' + drive.audio.engineFreq);

// M toggles mute and survives UI
await page.keyboard.press('KeyM');
await new Promise(r => setTimeout(r, 80));
const muted = await page.evaluate(() => ({ audio: window.__NH.audioState, chip: document.getElementById('soundLabel').textContent, stored: JSON.parse(localStorage.getItem('neonHarborAudioV1')) }));
assert.equal(muted.audio.muted, true);
assert.equal(muted.audio.masterGain, 0);
assert.equal(muted.chip, 'OFF');
assert.equal(muted.stored.muted, true);
await page.keyboard.press('KeyM');
await new Promise(r => setTimeout(r, 80));
assert.equal((await page.evaluate(() => window.__NH.audioState.muted)), false);

// O opens settings, world freezes
const beforeOpen = await page.evaluate(() => +window.__NH.playerCar.speed.toFixed(3));
await page.keyboard.press('KeyO');
await new Promise(r => setTimeout(r, 100));
const opened = await page.evaluate(() => {
  const N = window.__NH;
  const card = document.querySelector('.settings-card').getBoundingClientRect();
  const speedBefore = N.player.inCar.speed;
  N.step(.8);
  return { open: N.settingsOpen, panel: !document.getElementById('settings').hidden, card: { x: Math.round(card.x), y: Math.round(card.y), w: Math.round(card.width), h: Math.round(card.height) }, speedBefore: +speedBefore.toFixed(3), speedAfter: +N.player.inCar.speed.toFixed(3) };
});
assert.equal(opened.open, true);
assert.equal(opened.panel, true);
assert.ok(opened.card.w > 350 && opened.card.w <= 440);
assert.ok(opened.card.y >= 0 && opened.card.y + opened.card.h <= 900);
assert.equal(opened.speedAfter, beforeOpen, 'world must freeze while settings is open');

// master slider 30
await page.evaluate(() => { const el = document.getElementById('volMaster'); el.value = '30'; el.dispatchEvent(new Event('input', { bubbles: true })); });
await new Promise(r => setTimeout(r, 60));
const low = await page.evaluate(() => ({ audio: window.__NH.audioState, label: document.getElementById('soundLabel').textContent, val: document.getElementById('volMasterVal').textContent }));
assert.equal(low.audio.volume, 30);
assert.ok(Math.abs(low.audio.masterGain - 0.108) < 0.002, 'master 30 -> 0.108, got ' + low.audio.masterGain);
assert.equal(low.label, '30'); assert.equal(low.val, '30');

// engine / sfx buses are independently adjustable
await page.evaluate(() => {
  const e = document.getElementById('volEngine'); e.value = '40'; e.dispatchEvent(new Event('input', { bubbles: true }));
  const s = document.getElementById('volSfx'); s.value = '60'; s.dispatchEvent(new Event('input', { bubbles: true }));
});
await new Promise(r => setTimeout(r, 60));
const buses = await page.evaluate(() => window.__NH.audioState);
assert.equal(buses.engineMix, 40); assert.equal(buses.sfxMix, 60);
assert.ok(Math.abs(buses.engineBusGain - 0.4) < 0.002, 'engine bus 40 -> 0.4, got ' + buses.engineBusGain);
assert.ok(Math.abs(buses.sfxBusGain - 0.6) < 0.002, 'sfx bus 60 -> 0.6, got ' + buses.sfxBusGain);

// mute button in panel
await page.click('#muteToggle');
await new Promise(r => setTimeout(r, 80));
const panelMute = await page.evaluate(() => ({ audio: window.__NH.audioState, text: document.getElementById('muteToggle').textContent }));
assert.equal(panelMute.audio.muted, true); assert.equal(panelMute.audio.masterGain, 0); assert.equal(panelMute.text, '取消静音');
await page.click('#muteToggle');
await new Promise(r => setTimeout(r, 50));
assert.equal((await page.evaluate(() => window.__NH.audioState.muted)), false);

// close and verify persisted 30
await page.click('#settingsClose');
await new Promise(r => setTimeout(r, 80));
const closed = await page.evaluate(() => ({ open: window.__NH.settingsOpen, panel: document.getElementById('settings').hidden, stored: JSON.parse(localStorage.getItem('neonHarborAudioV1')) }));
assert.equal(closed.open, false); assert.equal(closed.panel, true); assert.equal(closed.stored.volume, 30);

// siren distance attenuation: near cop louder than far cop
const siren = await page.evaluate(() => {
  const N = window.__NH;
  N.setWanted(3); N.spawnCop(); N.step(.2);
  const cop = N.cops[0];
  cop.pos.set(N.player.pos.x + 12, cop.pos.y, N.player.pos.z + 4);
  N.step(.45);
  const near = N.audioState;
  cop.pos.set(N.player.pos.x + 220, cop.pos.y, N.player.pos.z + 60);
  N.step(.9);
  const far = N.audioState;
  return { near, far };
});
assert.ok(siren.near.sirenGain > .03, 'near siren should be audible, got ' + siren.near.sirenGain);
assert.ok(siren.far.sirenGain < siren.near.sirenGain * .35, 'far siren should attenuate: ' + JSON.stringify(siren));

// mobile layout and entry
const mobile = await browser.newPage();
await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
mobile.on('pageerror', e => errors.push('mobile: ' + e.message));
await mobile.goto('file:///home/user/Doubao/chats/38450328460759042/neon-harbor/index.html', { waitUntil: 'load', timeout: 120000 });
await mobile.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 120000 });
await mobile.click('#startBtn');
await new Promise(r => setTimeout(r, 250));
const mobChip = await mobile.evaluate(() => { const r = document.getElementById('soundChip').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), text: document.getElementById('soundLabel').textContent }; });
assert.ok(mobChip.x >= 0 && mobChip.x + mobChip.w <= 390);
assert.ok(mobChip.y >= 0 && mobChip.y + mobChip.h <= 180);
await mobile.click('#soundChip');
await new Promise(r => setTimeout(r, 200));
const mobPanel = await mobile.evaluate(() => { const N = window.__NH; const card = document.querySelector('.settings-card').getBoundingClientRect(); return { open: N.settingsOpen, panel: !document.getElementById('settings').hidden, card: { x: Math.round(card.x), y: Math.round(card.y), w: Math.round(card.width), h: Math.round(card.height) } }; });
assert.equal(mobPanel.open, true); assert.equal(mobPanel.panel, true);
assert.ok(mobPanel.card.x >= 0 && mobPanel.card.x + mobPanel.card.w <= 390);
assert.ok(mobPanel.card.y >= 0 && mobPanel.card.y + mobPanel.card.h <= 844);
await mobile.click('#settingsClose');
await new Promise(r => setTimeout(r, 100));
assert.equal(await mobile.evaluate(() => window.__NH.settingsOpen), false);

console.log(JSON.stringify({ base, drive, opened, low, siren, mobChip, mobPanel, errors }, null, 2));
assert.deepEqual(errors, []);
await browser.close();
