import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
const logs=[]; page.on('pageerror',e=>logs.push('ERR '+e.message)); page.on('console',m=>{if(m.type()==='error')logs.push('CON '+m.text());});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await new Promise(r=>setTimeout(r,1500)); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,500));
// enter car and teleport to hub
await page.evaluate(()=>{const N=window.__NH; N.player.pos.set(2,.28,37); N.player.group.position.copy(N.player.pos); N.startMission; N.step(.05);});
await page.keyboard.press('KeyF'); await new Promise(r=>setTimeout(r,300));
await page.evaluate(()=>window.__NH.step(.05));
console.log('inCar', await page.evaluate(()=>({inCar:!!window.__NH.player.inCar, car:window.__NH.playerCar?.type})));
await page.evaluate(()=>{const N=window.__NH; N.teleport(0,58,true); N.step(.3);});
let st=await page.evaluate(()=>{const N=window.__NH; return {mission:N.mission?{type:N.mission.type,name:N.mission.name,timer:+N.mission.timer.toFixed(1),marker:N.mission.marker?{x:+N.mission.marker.x.toFixed(1),z:+N.mission.marker.z.toFixed(1)}:null}:null, hidden:document.getElementById('mission').hidden, title:document.getElementById('missionTitle').textContent, sub:document.getElementById('missionSub').textContent, timer:document.getElementById('missionTimer').textContent, cash:document.getElementById('cashText').textContent};});
console.log('missionStart', JSON.stringify(st,null,2));
// teleport to marker if any
await page.evaluate(()=>{const N=window.__NH; if(N.mission&&N.mission.marker) N.teleport(N.mission.marker.x,N.mission.marker.z,!!N.player.inCar); N.step(.5);});
st=await page.evaluate(()=>{const N=window.__NH; return {mission:!!N.mission, cash:document.getElementById('cashText').textContent, toast:document.getElementById('toast').textContent, hidden:document.getElementById('mission').hidden};});
console.log('afterMarker', JSON.stringify(st));
// cops
await page.evaluate(()=>{const N=window.__NH; N.crime(3); N.step(4);});
st=await page.evaluate(()=>{const N=window.__NH; return {wanted:N.wanted, cops:N.cops.length, mission:!!N.mission, stars:[...document.querySelectorAll('#stars i')].map(x=>x.className), speed:document.getElementById('speedNum').textContent};});
console.log('cops', JSON.stringify(st));
await page.screenshot({path:'shots/cops.png'});
console.log('logs',logs);
await browser.close();
