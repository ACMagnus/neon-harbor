import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage(); await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:60000}); await page.tap('#startBtn'); await new Promise(r=>setTimeout(r,400));
// joystick on foot
const a=await page.evaluate(()=>{const s=document.querySelector('.stick').getBoundingClientRect(); const x=s.x+s.width/2,y=s.y+s.height/2; const el=document.querySelector('.stick'); el.dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,clientX:x,clientY:y,bubbles:true})); el.dispatchEvent(new PointerEvent('pointermove',{pointerId:7,clientX:x+30,clientY:y,bubbles:true})); return {x,y,pos:{x:window.__NH.player.pos.x,z:window.__NH.player.pos.z}, mobile:window.__NH.mobile};});
await page.evaluate(()=>window.__NH.step(1));
const b=await page.evaluate(()=>({pos:{x:+window.__NH.player.pos.x.toFixed(1),z:+window.__NH.player.pos.z.toFixed(1)}, mobile:{x:+window.__NH.mobile.x.toFixed(2),y:+window.__NH.mobile.y.toFixed(2),active:window.__NH.mobile.active}}));
await page.evaluate(()=>{const el=document.querySelector('.stick'); el.dispatchEvent(new PointerEvent('pointerup',{pointerId:7,bubbles:true}));});
console.log('stick',a,b);
// enter car + gas
await page.evaluate(()=>{const N=window.__NH; N.teleport(4,37,true); N.step(.2);});
const before=await page.evaluate(()=>({inCar:!!window.__NH.player.inCar,speed:window.__NH.player.inCar?.speed}));
await page.evaluate(()=>{const el=document.querySelector('[data-touch="gas"]'); const r=el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent('pointerdown',{pointerId:8,clientX:r.x+r.width/2,clientY:r.y+r.height/2,bubbles:true}));});
await page.evaluate(()=>window.__NH.step(1));
const after=await page.evaluate(()=>({inCar:!!window.__NH.player.inCar,speed:+(window.__NH.player.inCar?.speed||0).toFixed(2),gas:window.__NH.mobile.gas}));
await page.evaluate(()=>{document.querySelector('[data-touch="gas"]').dispatchEvent(new PointerEvent('pointerup',{pointerId:8,bubbles:true}));});
console.log('gas',before,after);
await page.screenshot({path:'shots/mobile-gas.png'});
await browser.close();
