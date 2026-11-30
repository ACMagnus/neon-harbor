import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:60000}); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,400));
await page.evaluate(()=>{const N=window.__NH; N.teleport(0,251.8,true); N.player.inCar.heading=Math.PI; N.step(.1);});
console.log(await page.evaluate(()=>{const N=window.__NH; const cam=N.camera.position; const car=N.player.inCar.pos; const near=N.buildings.filter(b=>Math.abs(b.z-230)<40||Math.abs(b.z-251)<20).slice(0,20).map(b=>({x:+b.x.toFixed(1),z:+b.z.toFixed(1),w:+b.w.toFixed(1),d:+b.d.toFixed(1),h:+b.h.toFixed(1)})); const inside=N.solids.filter(b=>cam.x>b.x0&&cam.x<b.x1&&cam.z>b.z0&&cam.z<b.z1).map(b=>({x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z1,y1:b.y1})); return {cam:{x:cam.x,y:cam.y,z:cam.z}, car:{x:car.x,z:car.z}, inside, near};}));
console.log('solid near', await page.evaluate(()=>{const N=window.__NH; return N.solids.filter(b=>Math.abs((b.z0+b.z1)/2-230)<60).slice(0,10).map(b=>({x0:+b.x0.toFixed(1),x1:+b.x1.toFixed(1),z0:+b.z0.toFixed(1),z1:+b.z1.toFixed(1),y1:+b.y1.toFixed(1)}));}));
await browser.close();
