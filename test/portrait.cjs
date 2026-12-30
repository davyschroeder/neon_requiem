// Upright phone (360×638, touch): title menu, voice panel, dialogue, choices, inventory, computer and every puzzle
// must be readable and fit the screen width; turning the phone puts everything back in the stage.
// Needs playwright-core and Google Chrome. Usage: node test/portrait.cjs
'use strict';
const {chromium}=require('playwright-core');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),shots=process.env.GAME_SHOTS;
if(shots)fs.mkdirSync(shots,{recursive:true});
const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'content-type':f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(r)});
(async()=>{
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});
  const ctx=await browser.newContext({viewport:{width:360,height:638},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const shot=async n=>{await page.waitForTimeout(350);if(shots)await page.screenshot({path:path.join(shots,'portrait-'+n+'.jpg'),type:'jpeg',quality:80})};
  // the box is on screen, uses the width, and does not scroll sideways
  const fits=async(sel,minH)=>{const b=await page.evaluate(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom,h:r.height,sw:e.scrollWidth-e.clientWidth}},sel);
    assert.ok(b.l>=0&&b.r<=360&&b.t>=0&&b.b<=639,sel+' on screen '+JSON.stringify(b));assert.ok(b.sw<=1,sel+' scrolls sideways by '+b.sw);if(minH)assert.ok(b.h>=minH,sel+' height '+b.h)};
  try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');await page.waitForTimeout(1200);
    await fits('#below .menu',180);await shot('title');
    await page.tap('#btnNew');await page.waitForTimeout(300);await fits('#pauseBox',400);await fits('#pauseBox [data-v=off]',44);await shot('voices');
    await page.tap('#pauseBox [data-v=off]');await page.waitForTimeout(400);
    await page.evaluate(()=>csNext());await page.waitForTimeout(300);await fits('#csCap',40);await shot('intro');
    await page.evaluate(()=>{if(CS)endCutscene()});await page.waitForTimeout(1200);
    await fits('#dlg',100);
    for(let i=0;i<20&&await page.evaluate(()=>dlgWrap.classList.contains('on'));i++){await page.tap('#dlg');await page.waitForTimeout(120)}
    await page.evaluate(()=>{window.__p=0;restore({scene:'street',inv:Object.keys(ITEMS).slice(0,9),flags:{visited_street:true}});choose('TAM','The usual, or something else tonight?',[['The usual.',()=>{__p=1}],['Tell me about the man in the grey coat.',()=>{__p=2}]])});
    await fits('#dlg',150);await shot('choices');await page.tap('#choices button:nth-child(2)');assert.equal(await page.evaluate(()=>__p),2);
    await page.tap('#btnInv');await fits('#invPanel',100);await page.tap('#btnInv');
    await page.evaluate(()=>{restore({scene:'apt',inv:[],flags:{visited_apt:true,power:true}});openOS('mara','wire')});await page.waitForTimeout(500);await fits('.osFrame',600);
    await page.tap('.split .list .row');await shot('computer');await page.evaluate(()=>closeOS());
    const puzzles=['openFusePuzzle()',"openKeypad('Lift',4,'0000',()=>{},'Four digits.')",'openCocktail()','openMonthDrawers()','openPattern()','openPiano()','openLocker()','openBuoys()','openCircuit()'];
    for(const c of puzzles){const n=c.match(/open(\w+)/)[1].toLowerCase();await page.evaluate(c=>{(0,eval)(c)},c);await page.waitForTimeout(150);await fits('#modalBox',100);await shot(n);await page.evaluate(()=>closeModal());
      await page.evaluate(()=>{for(let i=0;i<8&&dlgWrap.classList.contains('on');i++)next()})}
    await page.setViewportSize({width:800,height:360});await page.waitForTimeout(400);
    assert.ok(await page.evaluate(()=>['dlgWrap','modal','os','pause','invPanel'].every(i=>document.getElementById('stageWrap').contains(document.getElementById(i)))&&!document.documentElement.classList.contains('portrait')),'landscape restores the stage');
    assert.deepEqual(errors,[]);
    console.log('Portrait OK: title, voices, dialogue, choices, inventory, computer,',puzzles.length,'puzzles, rotation.');
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
