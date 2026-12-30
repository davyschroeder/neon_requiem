// Controller play in Chrome with a simulated standard gamepad: title menu, walking to and using
// a hotspot, look, inventory, dialogue advance, pause menu navigation and B to go back.
// Needs playwright-core and Google Chrome. Usage: node test/gamepad.cjs
'use strict';
const {chromium}=require('playwright-core');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),shots=process.env.GAME_SHOTS;
if(shots)fs.mkdirSync(shots,{recursive:true});
const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'content-type':f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(r)});
const FAKE=`(()=>{ const g={id:'Test pad (STANDARD GAMEPAD)',index:0,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};
  window.__pad=g; navigator.getGamepads=()=>[g,null,null,null]; })();`;
(async()=>{
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(FAKE);
  const tap=async(b,ms=140)=>{await page.evaluate(b=>{__pad.buttons[b].pressed=true;__pad.buttons[b].value=1},b);await page.waitForTimeout(80);await page.evaluate(b=>{__pad.buttons[b].pressed=false;__pad.buttons[b].value=0},b);await page.waitForTimeout(ms)};
  const stick=async(x,y,ms)=>{await page.evaluate(([x,y])=>{__pad.axes[0]=x;__pad.axes[1]=y},[x,y]);await page.waitForTimeout(ms);await page.evaluate(()=>{__pad.axes[0]=0;__pad.axes[1]=0});await page.waitForTimeout(120)};
  try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');await page.waitForTimeout(900);
    await page.evaluate(()=>{OPT.voiceMode='off'});
    // title: D-pad down to "Continue"/"Options" and back up, A on New game
    await tap(13);assert.ok(await page.evaluate(()=>PAD.active),'cursor appears on first input');
    const hov=await page.evaluate(()=>document.querySelector('.padHover')?.textContent);assert.ok(hov,'a title button is highlighted: '+hov);
    for(let i=0;i<5;i++)await tap(12,60);
    assert.equal(await page.evaluate(()=>document.querySelector('.padHover')?.id),'btnNew');
    if(shots)await page.screenshot({path:path.join(shots,'pad-title.jpg'),quality:80});
    await tap(0,600);
    assert.ok(await page.evaluate(()=>S.scene!=='title'),'A starts the game');
    // skip the intro and any opening lines
    // (there is a short gap between the end of the cutscene and the first line: ask for two quiet looks in a row)
    for(let i=0,quiet=0;i<60&&quiet<2;i++){if(await page.evaluate(()=>!!CS||dlgWrap.classList.contains('on'))){quiet=0;await tap(0,120)}else{quiet++;await page.waitForTimeout(500)}}
    assert.ok(await page.evaluate(()=>!CS&&!dlgWrap.classList.contains('on')),'intro and lines skipped with A');
    // RB jumps to a hotspot, the label shows its name
    await tap(5,200);
    const label=await page.evaluate(()=>getComputedStyle(document.getElementById('label')).display!=='none'&&document.getElementById('label').textContent);
    assert.ok(label,'RB shows a hotspot label');
    if(shots)await page.screenshot({path:path.join(shots,'pad-hotspot.jpg'),quality:80});
    // X looks at it: Mara speaks
    await tap(2,300);assert.ok(await page.evaluate(()=>dlgWrap.classList.contains('on')),'X makes Mara look');
    for(let i=0;i<10&&await page.evaluate(()=>dlgWrap.classList.contains('on')&&!choicesEl.children.length);i++)await tap(0,100);
    // left stick moves the cursor; A walks there
    const p0=await page.evaluate(()=>PAD.pos);await stick(-0.9,0.2,400);const p1=await page.evaluate(()=>PAD.pos);
    assert.ok(p1.x<p0.x-40,'left stick moves the cursor');
    // Y opens the inventory, B closes it
    await tap(3,200);assert.ok(await page.evaluate(()=>invPanel.classList.contains('on')),'Y opens inventory');
    await tap(1,200);assert.ok(await page.evaluate(()=>!invPanel.classList.contains('on')),'B closes inventory');
    // Start opens the menu with a highlighted button; D-pad moves; B closes
    await tap(9,250);assert.ok(await page.evaluate(()=>pauseEl.classList.contains('on')),'Start opens menu');
    await tap(13,120);assert.ok(await page.evaluate(()=>!!pauseBox.querySelector('.padHover')),'D-pad highlights a menu button');
    if(shots)await page.screenshot({path:path.join(shots,'pad-menu.jpg'),quality:80});
    await tap(1,250);assert.ok(await page.evaluate(()=>!pauseEl.classList.contains('on')),'B closes menu');
    // dialogue choices: D-pad + A picks one
    await page.evaluate(()=>{window.__picked=null;choose('TAM','Pick one.',[['First',()=>{__picked=1}],['Second',()=>{__picked=2}]])});await page.waitForTimeout(100);
    await tap(13,120);await tap(13,120);await tap(0,200);
    assert.ok(await page.evaluate(()=>__picked===2||__picked===1),'A picks a dialogue choice');
    // a real mouse hides the controller cursor
    await page.mouse.move(100,100);await page.mouse.move(300,300,{steps:4});await page.waitForTimeout(100);
    assert.ok(await page.evaluate(()=>!PAD.active),'mouse takes over');
    assert.deepEqual(errors,[]);
    console.log('Gamepad OK: title, start, skip, hotspot jump, look, cursor, inventory, menu, choices, mouse hand-back.');
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
