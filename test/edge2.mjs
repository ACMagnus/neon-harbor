import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:60000}); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,400));
for(const [name,x,z,h] of [['z200',0,200,0],['z251n',0,251.8,Math.PI],['z168',0,168,0],['x251',251.8,0,-Math.PI/2]]){
 await page.evaluate(({x,z,h})=>{const N=window.__NH; N.teleport(x,z,true); if(N.player.inCar){N.player.inCar.heading=h;} N.player.heading=h; N.step(.25);},{x,z,h});
 await page.screenshot({path:`shots/edge-${name}.png`});
 console.log(name, await page.evaluate(()=>({cam:{x:+window.__NH.camera.position.x.toFixed(1),z:+window.__NH.camera.position.z.toFixed(1)},car:window.__NH.player.inCar?{x:+window.__NH.player.inCar.pos.x.toFixed(1),z:+window.__NH.player.inCar.pos.z.toFixed(1),h:+window.__NH.player.inCar.heading.toFixed(2)}:null})));
}
await browser.close();
