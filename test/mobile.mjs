import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage();
await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
const logs=[]; page.on('pageerror',e=>logs.push('ERR '+e.message)); page.on('console',m=>{if(m.type()==='error')logs.push('CON '+m.text());});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:60000});
await page.screenshot({path:'shots/mobile-start.png'});
await page.tap('#startBtn'); await new Promise(r=>setTimeout(r,700));
await page.evaluate(()=>window.__NH.step(1));
const info=await page.evaluate(()=>{
 const H=document.getElementById('hud'), s=document.getElementById('speedo');
 const btns=[...document.querySelectorAll('.touch-btn,.tbtn,.mobile button')].map(b=>({id:b.id,text:b.textContent.trim(),rect:(()=>{const r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)})()}));
 return {mobile:window.__NH.mobile, started:window.__NH.started, canvas:[document.getElementById('scene').width,document.getElementById('scene').height], hud:H.getBoundingClientRect().toJSON(), speedo:{hidden:s.hidden,display:getComputedStyle(s).display,rect:s.getBoundingClientRect().toJSON()}, help:getComputedStyle(document.getElementById('helpMini')).display, btns};
});
console.log(JSON.stringify(info,null,1)); console.log(logs);
await page.screenshot({path:'shots/mobile.png'});
// landscape
await page.setViewport({width:844,height:390,deviceScaleFactor:2,isMobile:true,hasTouch:true}); await new Promise(r=>setTimeout(r,600)); await page.evaluate(()=>window.__NH.step(.2));
console.log('landscape', await page.evaluate(()=>({canvas:[document.getElementById('scene').width,document.getElementById('scene').height], mobile:window.__NH.mobile, speedo:getComputedStyle(document.getElementById('speedo')).display})));
await page.screenshot({path:'shots/mobile-land.png'});
await browser.close();
