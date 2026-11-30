import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage(); await page.setViewport({width:1280,height:720});
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:60000}); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,300));
await page.evaluate(()=>{window.__NH.crime(2);});
for (let i=0;i<26;i++) {
  await page.evaluate(()=>{
    const N=window.__NH, cs=N.cops;
    const corners=[[-220,-220],[220,-220],[-220,220],[220,220]];
    let best=corners[0], bd=-1;
    for(const c of corners){let d=1e9;for(const cop of cs)d=Math.min(d,Math.hypot(c[0]-cop.pos.x,c[1]-cop.pos.z));if(d>bd){bd=d;best=c;}}
    N.teleport(best[0],best[1],false); N.step(1);
  });
  if(i===5) console.log('early', await page.evaluate(()=>({wanted:window.__NH.wanted,heat:+window.__NH.heat.toFixed(1),text:document.getElementById('escapeText').textContent})));
}
console.log(await page.evaluate(()=>({wanted:window.__NH.wanted, heat:+window.__NH.heat?.toFixed?.(1), escapeHidden:document.getElementById('escape').hidden, escapeText:document.getElementById('escapeText').textContent, cops:window.__NH.cops.length})));
console.log('errors',errs);
await browser.close();
