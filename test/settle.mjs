import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:60000}); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,400));
for(const [name,x,z,h] of [['south0',0,240,0],['southPi',0,240,Math.PI],['east',240,0,-Math.PI/2]]){
 await page.evaluate(({x,z,h})=>{const N=window.__NH; N.teleport(x,z,true); N.player.inCar.heading=h; N.player.inCar.speed=0; N.look(h+Math.PI,.32,11.6); N.step(2.2);},{x,z,h});
 await page.screenshot({path:`shots/settle-${name}.png`});
 console.log(name,await page.evaluate(()=>({cam:{x:+window.__NH.camera.position.x.toFixed(1),y:+window.__NH.camera.position.y.toFixed(1),z:+window.__NH.camera.position.z.toFixed(1)}, car:{x:+window.__NH.player.inCar.pos.x.toFixed(1),z:+window.__NH.player.inCar.pos.z.toFixed(1)}})));
}
await browser.close();
