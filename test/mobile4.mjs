import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();
await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load',timeout:120000});
console.log('loaded');
await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:120000});
console.log('ready');
await page.click('#startBtn');
await new Promise(r=>setTimeout(r,300));
console.log('started', await page.evaluate(()=>({mobile:window.__NH.mobile, pr:window.__NH.pixelRatio, body:document.body.className})));
// in car: speed chip should show
await page.evaluate(()=>{const N=window.__NH;N.teleport(4,37,true);N.step(.2);N.player.inCar.speed=8;N.step(.3);});
const car=await page.evaluate(()=>({inCar:!!window.__NH.player.inCar, msHidden:document.getElementById('mspeed').hidden, msText:document.getElementById('mspeedNum').textContent, speed:+window.__NH.player.inCar.speed.toFixed(2)}));
console.log('car',car);
// gas button press -> speed changes
const gas=await page.evaluate(()=>{const el=document.querySelector('[data-touch="gas"]');const r=el.getBoundingClientRect();el.dispatchEvent(new PointerEvent('pointerdown',{pointerId:9,pointerType:'touch',clientX:r.x+r.width/2,clientY:r.y+r.height/2,bubbles:true,cancelable:true}));return {hidden:el.hidden,rect:[r.x|0,r.y|0,r.width|0,r.height|0],gas:window.__NH.mobile.gas};});
await page.evaluate(()=>window.__NH.step(.8));
const gasAfter=await page.evaluate(()=>({speed:+(window.__NH.player.inCar?.speed||0).toFixed(2),gas:window.__NH.mobile.gas}));
await page.evaluate(()=>{const el=document.querySelector('[data-touch="gas"]');el.dispatchEvent(new PointerEvent('pointerup',{pointerId:9,pointerType:'touch',bubbles:true}));});
console.log('gas',gas,gasAfter,await page.evaluate(()=>window.__NH.mobile.gas));
// exit + joystick
await page.evaluate(()=>{const N=window.__NH; if(N.player.inCar){N.player.inCar.speed=0; document.querySelector('[data-touch="enter"]').click();} N.teleport(0,24,false);});
console.log('onFoot', await page.evaluate(()=>({inCar:!!window.__NH.player.inCar, x:window.__NH.player.pos.x, z:window.__NH.player.pos.z, msHidden:document.getElementById('mspeed').hidden})));
const before=await page.evaluate(()=>({x:window.__NH.player.pos.x,z:window.__NH.player.pos.z}));
const stick=await page.evaluate(()=>{const el=document.querySelector('.stick');const r=el.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;el.dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,pointerType:'touch',clientX:x,clientY:y,bubbles:true,cancelable:true}));el.dispatchEvent(new PointerEvent('pointermove',{pointerId:7,pointerType:'touch',clientX:x+30,clientY:y,bubbles:true,cancelable:true}));return {mx:+window.__NH.mobile.x.toFixed(2),my:+window.__NH.mobile.y.toFixed(2),active:window.__NH.mobile.active};});
await page.evaluate(()=>window.__NH.step(.8));
const after=await page.evaluate(()=>({x:+window.__NH.player.pos.x.toFixed(2),z:+window.__NH.player.pos.z.toFixed(2)}));
await page.evaluate(()=>{const el=document.querySelector('.stick');el.dispatchEvent(new PointerEvent('pointerup',{pointerId:7,pointerType:'touch',bubbles:true}));});
console.log('stick',stick,{before,after});
console.log('errors',errs);
await browser.close();
