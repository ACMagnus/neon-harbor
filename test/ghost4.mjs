import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await new Promise(r=>setTimeout(r,1200)); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,500));
const info=await page.evaluate(()=>{
  const x=1375,y=675;
  const list=[...document.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;}).map(e=>({tag:e.tagName,id:e.id,cls:String(e.className).slice(0,40),text:(e.textContent||'').trim().slice(0,40),op:getComputedStyle(e).opacity,dis:getComputedStyle(e).display,pe:getComputedStyle(e).pointerEvents}));
  return {list, bodyText:document.body.innerText.slice(0,300)};
});
console.log(JSON.stringify(info,null,1));
await page.evaluate(()=>{document.getElementById('hud').style.display='none';});
await page.screenshot({path:'shots/ghost-nohud.png'});
await page.evaluate(()=>{document.getElementById('scene').style.display='none';});
await page.screenshot({path:'shots/ghost-nocanvas.png'});
await browser.close();
