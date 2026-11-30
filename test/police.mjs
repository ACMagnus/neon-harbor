import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1440,900']});
const page=await browser.newPage(); await page.setViewport({width:1440,height:900});
const logs=[]; page.on('pageerror',e=>logs.push('ERR '+e.message)); page.on('console',m=>{if(m.type()==='error')logs.push('CON '+m.text());});
await page.goto('file://'+process.cwd()+'/index.html',{waitUntil:'load'}); await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.hidden;},{timeout:60000}); await page.click('#startBtn'); await new Promise(r=>setTimeout(r,500));
await page.evaluate(()=>{const N=window.__NH; N.player.pos.set(2,.28,37); N.player.group.position.copy(N.player.pos); N.step(.02);});
await page.keyboard.press('KeyF'); await new Promise(r=>setTimeout(r,300));
await page.evaluate(()=>{const N=window.__NH; N.teleport(0,90,true); N.crime(3); N.step(16);});
const st=await page.evaluate(()=>{const N=window.__NH; return {wanted:N.wanted, cops:N.cops.map(c=>({x:+c.pos.x.toFixed(1),z:+c.pos.z.toFixed(1),hp:c.hp,dist:+Math.hypot(c.pos.x-N.player.pos.x,c.pos.z-N.player.pos.z).toFixed(1)})), hp:N.player.hp, armor:N.player.armor, stars:[...document.querySelectorAll('#stars i')].map(x=>x.className), carSpeed:+(N.playerCar?.speed||0).toFixed(1)};});
console.log(JSON.stringify(st,null,2)); console.log(logs);
await page.screenshot({path:'shots/police-chase.png'});
// shoot a few times
await page.evaluate(()=>{const N=window.__NH; for(let i=0;i<8;i++){N.player.shootCool=0;N.shoot();} N.step(.2);});
console.log('afterShoot', await page.evaluate(()=>({wanted:window.__NH.wanted, hp:window.__NH.player.hp, cops:window.__NH.cops.length})));
await page.screenshot({path:'shots/shoot.png'});
// die + respawn
await page.evaluate(()=>{const N=window.__NH; N.hurt(300); N.step(.1);});
console.log('dead', await page.evaluate(()=>({dead:window.__NH.player.dead, wasted:document.getElementById('wasted').hidden, hp:window.__NH.player.hp})));
await page.screenshot({path:'shots/wasted.png'});
await page.evaluate(()=>window.__NH.respawn());
console.log('respawn', await page.evaluate(()=>({dead:window.__NH.player.dead, hp:window.__NH.player.hp, cash:window.__NH.player.cash, x:window.__NH.player.pos.x, z:window.__NH.player.pos.z})));
await browser.close();
