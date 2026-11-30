import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await new Promise(r=>setTimeout(r,1500)); await page.click('#startBtn');
const n=await page.evaluate(()=>new Promise(res=>{let c=0;const t=performance.now();function f(){c++;if(performance.now()-t<3000)requestAnimationFrame(f);else res({c,ms:performance.now()-t});}requestAnimationFrame(f);}));
console.log(n);
await browser.close();
