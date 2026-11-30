import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1280,800']});
const page=await browser.newPage(); await page.setViewport({width:1280,height:800});
const errors=[]; page.on('pageerror',e=>errors.push(e.message));
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'});
await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:120000});
await page.click('#startBtn'); await new Promise(r=>setTimeout(r,500));
const result=await page.evaluate(()=>{
  const N=window.__NH;
  // isolate the test from ambient peds/cops
  N.peds.forEach(p=>{p.down=true;p.aggro=0;});
  N.player.hp=100; N.player.armor=0; N.player.wanted=0;
  N.teleport(0,24,false); N.step(.2);
  const armed=N.spawnPedAt(3.2,24,'armed');
  armed.aggro=10; armed.cool=0;
  const before=N.player.hp; N.step(2.4); const after=N.player.hp;
  const aggro=armed.aggro;
  // civilian should take two standard shots, not one
  const civ=N.spawnPedAt(8,30,'civilian');
  const hp0=civ.hp; const hit1=N.damagePed(civ,34); const hp1=civ.hp; const hit2=N.damagePed(civ,34); const hp2=civ.hp; const down=civ.down;
  // brawler should close in and punch
  const brawl=N.spawnPedAt(4,26,'brawler'); brawl.aggro=10; brawl.cool=0;
  const hpB=N.player.hp; N.step(2.2); const afterB=N.player.hp;
  return {before,after,aggro,civ:{hp0,hp1,hp2,hit1,hit2,down},brawl:{hpB,afterB,dist:+Math.hypot(brawl.pos.x-N.player.pos.x,brawl.pos.z-N.player.pos.z).toFixed(2),aggro:brawl.aggro}};
});
assert.ok(result.after < result.before, 'armed pedestrian should shoot back'); assert.ok(result.after > 70, 'return fire should not delete player instantly');
assert.equal(result.civ.hp0,60); assert.equal(result.civ.hit1,false); assert.equal(result.civ.hit2,true); assert.equal(result.civ.down,true);
assert.ok(result.brawl.afterB < result.brawl.hpB, 'brawler should land a punch');
assert.deepEqual(errors,[]);
console.log(JSON.stringify({...result,damage:+(result.before-result.after).toFixed(2),errors},null,2)); console.log('ok'); await browser.close();
