import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await new Promise(r=>setTimeout(r,1500)); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,1500));
await page.evaluate(()=>document.getElementById('speedo').remove());
await new Promise(r=>setTimeout(r,500));
await page.screenshot({path:'shots/no-speedo.png'});
await browser.close();
