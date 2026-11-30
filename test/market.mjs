import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';
const browser = await puppeteer.launch({ executablePath:'/usr/local/bin/chromium', headless:'new', args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1280,800'] });
const page = await browser.newPage(); await page.setViewport({ width:1280, height:800 });
const errors=[]; page.on('pageerror', e=>errors.push(e.message));
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'});
await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:120000});
await page.click('#startBtn'); await new Promise(r=>setTimeout(r,500));

const meta=await page.evaluate(()=>({market:window.__NH.market, marker:!!window.__NH.landmarks.market, vendors:window.__NH.marketVendors.length, prompt:document.getElementById('prompt').textContent}));
assert.equal(meta.vendors,3); assert.equal(meta.marker,true); assert.equal(meta.market.sign,'NIGHT MARKET');

await page.evaluate(()=>{ window.__NH.teleport(-15.5,44,false); window.__NH.look(Math.PI/2,.3,6.2); window.__NH.step(.25); });
const outside=await page.evaluate(()=>({near:window.__NH.nearMarket(), prompt:document.getElementById('prompt').textContent.trim()}));
assert.equal(outside.near,true); assert.match(outside.prompt,/夜市/);

// E enters without walking through the wall
await page.keyboard.press('KeyE'); await page.evaluate(()=>window.__NH.step(.2));
const entered=await page.evaluate(()=>({x:+window.__NH.player.pos.x.toFixed(2),z:+window.__NH.player.pos.z.toFixed(2),y:+window.__NH.player.pos.y.toFixed(2)}));
assert.ok(entered.x < -19); assert.ok(Math.abs(entered.z-44)<.1); assert.equal(entered.y,.34);

// physical walk through the open front also works
await page.evaluate(()=>{ window.__NH.teleport(-15.5,44,false); window.__NH.look(Math.PI/2,.3,6.2); window.__NH.setKeys({KeyW:true}); window.__NH.step(2.0); window.__NH.setKeys({}); });
const walked=await page.evaluate(()=>({x:+window.__NH.player.pos.x.toFixed(2),y:+window.__NH.player.pos.y.toFixed(2)}));
assert.ok(walked.x < -20, 'player should walk through entrance, got '+walked.x); assert.equal(walked.y,.34);

// vendor purchase: armor +50 for $70
await page.evaluate(()=>{ const N=window.__NH; N.player.cash=500; N.player.armor=0; N.teleport(-36.1,44,false); N.step(.2); });
const vendor=await page.evaluate(()=>({name:window.__NH.nearVendor()?.name||null,prompt:document.getElementById('prompt').textContent}));
assert.equal(vendor.name,'防弹衣'); assert.match(vendor.prompt,/护甲 \+50/);
await page.keyboard.press('KeyE'); await page.evaluate(()=>window.__NH.step(.05));
const bought=await page.evaluate(()=>({cash:window.__NH.player.cash,armor:window.__NH.player.armor,toast:document.getElementById('toast').textContent}));
assert.equal(bought.cash,430); assert.equal(bought.armor,50); assert.match(bought.toast,/夜市 · 防弹衣/);

// mobile entry button appears next to the counter
const mobile=await browser.newPage(); await mobile.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
const mErrors=[]; mobile.on('pageerror',e=>mErrors.push(e.message));
await mobile.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'});
await mobile.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:120000});
await mobile.click('#startBtn'); await new Promise(r=>setTimeout(r,400));
await mobile.evaluate(()=>{ window.__NH.teleport(-36.1,44,false); window.__NH.step(.4); });
const btn=await mobile.evaluate(()=>{const b=document.getElementById('touchMarket');const r=b.getBoundingClientRect();return {display:getComputedStyle(b).display,w:Math.round(r.width),h:Math.round(r.height),label:b.querySelector('span').textContent};});
assert.equal(btn.display,'flex'); assert.equal(btn.label,'买'); assert.ok(btn.w>0&&btn.h>0);
assert.deepEqual(mErrors,[]); assert.deepEqual(errors,[]);
console.log(JSON.stringify({meta:{vendors:meta.vendors,marker:meta.marker},outside,entered,walked,vendor,bought,btn,errors},null,2));
console.log('ok');
await browser.close();
