import puppeteer from 'puppeteer-core';
const url='file://'+process.cwd()+'/index.html';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
const logs=[]; page.on('pageerror',e=>logs.push('ERR '+e.message)); page.on('console',m=>{if(m.type()==='error')logs.push('CON '+m.text());});
await page.goto(url,{waitUntil:'load'}); await new Promise(r=>setTimeout(r,2500));
console.log('pre', await page.evaluate(()=>({start:document.getElementById('startBtn').hidden, status:document.getElementById('loadStatus').textContent})));
await page.click('#startBtn'); await new Promise(r=>setTimeout(r,2500));
const st=await page.evaluate(()=>{
  const N=window.__NH; const sp=document.getElementById('speedo');
  return {
    started:N.started, inCar: !!N.player.inCar, groupVisible:N.player.group.visible,
    speedoHidden: sp.hidden, speedoDisplay:getComputedStyle(sp).display, speedoRect:sp.getBoundingClientRect().toJSON(),
    player:{x:N.player.pos.x,y:N.player.pos.y,z:N.player.pos.z,heading:N.player.heading},
    camera:{x:N.camera.position.x,y:N.camera.position.y,z:N.camera.position.z},
    parked:N.parked.map(c=>({type:c.type,x:+c.pos.x.toFixed(1),z:+c.pos.z.toFixed(1),y:+c.pos.y.toFixed(2),heading:+c.heading.toFixed(2)})),
    traffic:N.traffic.slice(0,3).map(c=>({x:+c.pos.x.toFixed(1),z:+c.pos.z.toFixed(1)})),
    missionHidden:document.getElementById('mission').hidden,
    canvas:{w:document.getElementById('scene').width,h:document.getElementById('scene').height}
  };
});
console.log(JSON.stringify(st,null,2)); console.log('logs',logs);
await browser.close();
