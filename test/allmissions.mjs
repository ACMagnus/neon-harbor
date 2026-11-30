import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
const logs=[]; page.on('pageerror',e=>logs.push('ERR '+e.message)); page.on('console',m=>{if(m.type()==='error')logs.push('CON '+m.text());});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:60000}); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,400));
const state=()=>page.evaluate(()=>{const N=window.__NH; return {type:N.mission?.type||null, stage:N.mission?.stage??null, marker:N.mission?.marker?{x:+N.mission.marker.x.toFixed(1),z:+N.mission.marker.z.toFixed(1)}:null, cash:N.player.cash, wanted:N.wanted, inCar:N.player.inCar?.type||null, missionCar:!!N.missionCar};});
async function start(n){await page.evaluate((n)=>{const N=window.__NH; N.setMissionsDone(n); N.startMission(); N.step(.1);},n); console.log('start',n,await state());}
// delivery
await start(0); let m=await state(); await page.evaluate(({x,z})=>{window.__NH.teleport(x,z,false);window.__NH.step(.3);},m.marker); console.log('delivery done',await state());
// repo
await start(1); await page.evaluate(()=>{window.__NH.enterMissionCar();window.__NH.step(.25);}); console.log('repo stage1',await state()); m=await state(); await page.evaluate(({x,z})=>{window.__NH.teleport(x,z,true);window.__NH.step(.3);},m.marker); console.log('repo done',await state());
// evade
await start(2); await page.evaluate(()=>{window.__NH.setWanted(0);window.__NH.step(.3);}); console.log('evade done',await state());
// race 3 checkpoints
await start(3);
for(let i=0;i<3;i++){m=await state(); await page.evaluate(({x,z})=>{window.__NH.teleport(x,z,true);window.__NH.step(.3);},m.marker); console.log('race',i+1,await state());}
// taxi: pick up at first marker, then deliver to the updated marker
await start(4);
await page.evaluate(()=>{const N=window.__NH; if(!N.player.inCar) N.teleport(4,37,true); N.step(.2);});
let taxi=await state(); console.log('taxi pickup',taxi);
await page.evaluate(({x,z})=>{const N=window.__NH; N.teleport(x,z,true); N.step(.3);},taxi.marker);
taxi=await state(); console.log('taxi stage',taxi);
await page.evaluate(({x,z})=>{const N=window.__NH; N.teleport(x,z,true); N.step(.3);},taxi.marker);
console.log('taxi done',await state());
console.log('logs',logs);
await page.screenshot({path:'shots/allmissions.png'});
await browser.close();
