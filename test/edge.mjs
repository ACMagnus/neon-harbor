import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:60000}); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,400));
await page.evaluate(()=>{const N=window.__NH; N.teleport(0,251.8,true); N.step(.3);});
console.log(await page.evaluate(()=>{const N=window.__NH; return {player:{x:N.player.pos.x,z:N.player.pos.z,h:N.player.heading}, cam:{x:N.camera.position.x,y:N.camera.position.y,z:N.camera.position.z}, car:N.player.inCar?{x:N.player.inCar.pos.x,z:N.player.inCar.pos.z,h:N.player.inCar.heading}:null};}));
await page.screenshot({path:'shots/edge.png'});
await browser.close();
