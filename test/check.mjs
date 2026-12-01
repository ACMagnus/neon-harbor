import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1280,height:800});
page.on('pageerror',e=>console.log('ERR',e.message));
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'});
await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:120000}); await page.click('#startBtn');
for (const [i,ms] of [[1,800],[2,2500],[3,5000]]) {
  await new Promise(r=>setTimeout(r,ms));
  const s=await page.evaluate(()=>{const sp=document.getElementById('speedo'); const N=window.__NH; return {inCar:!!N.player.inCar, vis:N.player.group.visible, hidden:sp.hidden, disp:getComputedStyle(sp).display, op:getComputedStyle(sp).opacity, rect:[sp.getBoundingClientRect().x,sp.getBoundingClientRect().y,sp.getBoundingClientRect().width,sp.getBoundingClientRect().height], text:sp.innerText};});
  console.log(i, JSON.stringify(s));
  await page.screenshot({path:'shots/new-'+i+'.png'});
}
await browser.close();
