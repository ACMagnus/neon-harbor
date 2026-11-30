import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
const logs=[]; page.on('pageerror',e=>logs.push('ERR '+e.message)); page.on('console',m=>{if(m.type()==='error')logs.push('CON '+m.text());});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await new Promise(r=>setTimeout(r,1500)); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,800));
console.log('walk0', await page.evaluate(()=>({z:window.__NH.player.pos.z, cam:window.__NH.camera.position.z})));
await page.evaluate(()=>{window.__NH.setKeys({KeyW:true}); window.__NH.step(2); window.__NH.setKeys({});});
console.log('walk2', await page.evaluate(()=>({z:+window.__NH.player.pos.z.toFixed(1), x:+window.__NH.player.pos.x.toFixed(1), camz:+window.__NH.camera.position.z.toFixed(1)})));
// teleport near car and enter
await page.evaluate(()=>{const N=window.__NH; const c=N.parked[0]; N.player.pos.set(c.pos.x-2.2,.28,c.pos.z); N.player.group.position.copy(N.player.pos);});
await page.keyboard.press('KeyF'); await new Promise(r=>setTimeout(r,500));
console.log('inCar', await page.evaluate(()=>({inCar:!!window.__NH.player.inCar, z:window.__NH.player.pos.z})));
await page.evaluate(()=>{window.__NH.setKeys({KeyW:true}); window.__NH.step(3); window.__NH.setKeys({}); window.__NH.step(.5);});
const st=await page.evaluate(()=>{const N=window.__NH; return {inCar:!!N.player.inCar, pos:{x:+N.player.pos.x.toFixed(1),z:+N.player.pos.z.toFixed(1)}, speed:+(N.playerCar?.speed||0).toFixed(1), mission:N.mission?{type:N.mission.type,name:N.mission.name,timer:+N.mission.timer.toFixed(1),marker:N.mission.marker?{x:+N.mission.marker.x.toFixed(1),z:+N.mission.marker.z.toFixed(1)}:null}:null, missionHidden:document.getElementById('mission').hidden, missionTitle:document.getElementById('missionTitle').textContent, timer:document.getElementById('missionTimer').textContent, speedShown:document.getElementById('speedNum').textContent, gear:document.getElementById('gear').textContent, wanted:N.wanted};});
console.log(JSON.stringify(st,null,2)); console.log(logs);
await page.screenshot({path:'shots/mission2.png'});
await browser.close();
