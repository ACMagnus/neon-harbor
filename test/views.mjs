import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:60000}); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,400));
await page.evaluate(()=>window.__NH.step(.01));
async function shot(name,px,py,pz,tx,ty,tz){await page.evaluate(({px,py,pz,tx,ty,tz})=>{const N=window.__NH; N.camera.position.set(px,py,pz); N.camera.lookAt(tx,ty,tz); N.renderer.render(N.scene,N.camera);},{px,py,pz,tx,ty,tz}); await page.screenshot({path:`shots/view-${name}.png`});}
await shot('south-edge',0,8,235,0,6,252);
await shot('north-edge',0,8,235,0,6,180);
await shot('south-out',0,25,290,0,5,220);
await shot('top',0,90,320,0,0,210);
await browser.close();
