import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:60000}); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,400));
await page.evaluate(()=>{const N=window.__NH; N.teleport(0,251.8,true); N.player.inCar.heading=Math.PI; N.autoStep(false); N.camera.position.set(0,12,235); N.camera.lookAt(0,8,215); N.scene.traverse(o=>{if(o.isMesh&&o.material){o.material.wireframe=true; o.material.color?.setHex(0x9966ff); o.material.emissive?.setHex(0x221133);}}); N.renderer.render(N.scene,N.camera);});
await page.screenshot({path:'shots/facade-debug.png'});
await browser.close();
