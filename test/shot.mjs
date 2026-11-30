import puppeteer from 'puppeteer-core';

const url = 'file://' + process.cwd() + '/index.html';
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--window-size=1440,900']
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
const logs = [];
page.on('console', m => logs.push('[console:' + m.type() + '] ' + m.text()));
page.on('pageerror', e => logs.push('[pageerror] ' + e.message));
page.on('requestfailed', r => logs.push('[requestfailed] ' + r.url() + ' ' + r.failure()?.errorText));
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return b && !b.hidden; }, { timeout: 60000 }).catch(e => logs.push('[wait] ' + e.message));
await new Promise(r => setTimeout(r, 1500));
await page.screenshot({ path: 'shots/01-loading.png' });
const state1 = await page.evaluate(() => ({ status: document.getElementById('loadStatus')?.textContent, errors: window.__errs || null, startHidden: document.getElementById('startBtn')?.hidden, body: document.body.className }));
console.log('STATE1', JSON.stringify(state1));
const btn = await page.$('#startBtn');
if (btn) { await btn.click(); console.log('clicked start'); }
await new Promise(r => setTimeout(r, 4000));
await page.screenshot({ path: 'shots/02-game.png' });
const state2 = await page.evaluate(() => ({
  status: document.getElementById('loadStatus')?.textContent,
  hudHidden: document.getElementById('hud')?.hidden,
  touchHidden: document.getElementById('touch')?.hidden,
  hp: document.getElementById('hpText')?.textContent,
  cash: document.getElementById('cashText')?.textContent,
  prompt: document.getElementById('prompt')?.textContent,
  missionHidden: document.getElementById('mission')?.hidden,
  canvas: (() => { const c = document.getElementById('scene'); return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight }; })()
}));
console.log('STATE2', JSON.stringify(state2));
console.log('LOGS', JSON.stringify(logs, null, 2));
// some interaction: press W for 1.2s, then screenshot
await page.keyboard.down('KeyW');
await new Promise(r => setTimeout(r, 1200));
await page.keyboard.up('KeyW');
await page.keyboard.press('KeyF');
await new Promise(r => setTimeout(r, 1000));
await page.screenshot({ path: 'shots/03-after-input.png' });
const state3 = await page.evaluate(() => ({ prompt: document.getElementById('prompt')?.textContent, speedoHidden: document.getElementById('speedo')?.hidden, body: document.body.className, hp: document.getElementById('hpText')?.textContent }));
console.log('STATE3', JSON.stringify(state3));
console.log('LOGS2', JSON.stringify(logs.slice(-30), null, 2));
await browser.close();
