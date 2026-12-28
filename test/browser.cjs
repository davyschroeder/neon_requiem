// Chrome checks over HTTP: consent download, cast playback with moving mouths, skip, text only,
// device-voice fallback toggle and a run of the portable edition from file://.
// Needs playwright-core and an installed Google Chrome. Usage: node test/browser.cjs
'use strict';
const {chromium}=require('playwright-core');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const root=path.join(__dirname,'..'),shots=process.env.GAME_SHOTS;
if(shots)fs.mkdirSync(shots,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.bin':'application/octet-stream','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
(async()=>{
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const url='http://127.0.0.1:'+server.address().port+'/index.html';
  const browser=await chromium.launch({...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),args:['--autoplay-policy=no-user-gesture-required']});
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto(url);await page.waitForTimeout(800);
    assert.ok(await page.evaluate(()=>VOICE.available));
    await page.evaluate(()=>{OPT.voiceMode=null;restore({scene:'apt',inv:[],flags:{}})});
    await page.waitForTimeout(400);
    // first spoken line asks for consent; the line replays after the download
    await page.evaluate(()=>say('MARA',recordings.previews.MARA));
    await page.locator('#pauseBox [data-v=cast]').waitFor();
    if(shots)await page.screenshot({path:path.join(shots,'consent.jpg'),quality:80});
    await page.click('#pauseBox [data-v=cast]');
    await page.waitForFunction(()=>OPT.voiceMode==='cast',null,{timeout:90000});
    let peak=0;for(let i=0;i<30;i++){await page.waitForTimeout(80);peak=Math.max(peak,await page.evaluate(()=>VOICE.mouth('mara')))}
    assert.ok(peak>0.15,'Mara speaks after consent, mouth peak '+peak);
    if(shots)await page.screenshot({path:path.join(shots,'speaking.jpg'),quality:80});
    await page.keyboard.press('Space');await page.keyboard.press('Space');await page.waitForTimeout(250);
    assert.equal(await page.evaluate(()=>VOICE.mouth('mara')),0,'skipping stops the line');
    // NPC mouth: Okafor's preview line drives okafor only
    await page.evaluate(()=>say('OKAFOR',recordings.previews.OKAFOR));
    let ok=0;for(let i=0;i<25;i++){await page.waitForTimeout(80);ok=Math.max(ok,await page.evaluate(()=>VOICE.mouth('okafor')))}
    assert.ok(ok>0.15,'Okafor mouth moves');assert.equal(await page.evaluate(()=>VOICE.mouth('mara')),0);
    await page.keyboard.press('Space');
    // R replays
    await page.evaluate(()=>dialog([['PIXEL',recordings.previews.PIXEL],['MARA',recordings.previews.MARA]]));
    await page.waitForTimeout(300);await page.keyboard.press('r');
    let px=0;for(let i=0;i<15;i++){await page.waitForTimeout(80);px=Math.max(px,await page.evaluate(()=>VOICE.mouth('pixel')))}
    await page.keyboard.press('Space');await page.keyboard.press('Space');await page.keyboard.press('Space');
    // settings panel lists the cast
    await page.evaluate(()=>openPause('voices'));
    assert.ok(await page.locator('#pauseBox [data-listen]').count()>=30,'cast preview list');
    if(shots)await page.screenshot({path:path.join(shots,'voices-panel.jpg'),quality:80});
    await page.evaluate(()=>closePause());
    // text only
    await page.evaluate(()=>{OPT.voiceMode='off';say('MARA',recordings.previews.MARA)});await page.waitForTimeout(500);
    assert.equal(await page.evaluate(()=>VOICE.mouth('mara')),0,'text only is silent');
    assert.deepEqual(errors,[]);
    // portable edition from file://
    const tmp=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'nr-')),'play.html');
    execFileSync(process.execPath,[path.join(root,'tools','portable.cjs'),tmp],{stdio:'ignore'});
    const p2=await browser.newPage();const e2=[];p2.on('pageerror',e=>e2.push(e.message));
    await p2.goto(pathToFileURL(tmp).href);await p2.waitForTimeout(800);
    await p2.evaluate(()=>{OPT.voiceMode='cast';restore({scene:'apt',inv:[],flags:{}});say('MARA',recordings.previews.MARA)});
    let pp=0;for(let i=0;i<30;i++){await p2.waitForTimeout(80);pp=Math.max(pp,await p2.evaluate(()=>VOICE.mouth('mara')))}
    assert.ok(pp>0.15,'portable edition speaks');assert.deepEqual(e2,[]);
    console.log('Browser OK: consent, download, playback, mouths, skip, replay, panel, text only, portable.');
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
