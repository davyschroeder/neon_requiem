// Renders every scene and the title in Chrome: no page errors, the canvas is not blank,
// Mara is drawn with a moving mouth while she speaks. With GAME_SHOTS=dir a JPEG per scene is saved
// (the workflow uploads them), which makes a visual before/after for graphics work.
// Needs playwright-core and Google Chrome. Usage: node test/scenes.cjs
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
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');await page.waitForTimeout(900);
    if(shots)await page.screenshot({path:path.join(shots,'scene-title.jpg'),quality:80});
    const ids=await page.evaluate(()=>{OPT.voiceMode='off';return Object.keys(SCENES)});
    for(const id of ids){
      await page.evaluate(id=>restore({scene:id,inv:[],flags:{['visited_'+id]:true}}),id);
      await page.waitForTimeout(700);
      const spread=await page.evaluate(()=>{const c=document.getElementById('stage'),x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data;let lo=255,hi=0;for(let i=0;i<d.length;i+=4*97){const v=(d[i]+d[i+1]+d[i+2])/3;if(v<lo)lo=v;if(v>hi)hi=v}return hi-lo});
      assert.ok(spread>40,id+' renders (contrast '+spread.toFixed(0)+')');
      if(shots)await page.screenshot({path:path.join(shots,'scene-'+id+'.jpg'),quality:78});
    }
    const art=await page.evaluate(()=>({failed:REMASTER.stats.failed,scenes:Object.keys(REMASTER.stats.drawn).length,expected:REMASTER.expected}));
    assert.deepEqual(art.failed,[],'artwork that failed to load');assert.equal(art.scenes,art.expected,'every scene plate drawn');
    // Mara's portrait follows the line she says; Ines has her own
    const face=async(w,t)=>page.evaluate(([w,t])=>{S.flags.x=1;say(w,t);return new Promise(r=>setTimeout(()=>{const p=document.getElementById('remasterPortrait');r([p.dataset.expression,p.style.backgroundImage.length>1000]);next();next()},120))},[w,t]);
    assert.deepEqual(await face('MARA','Nice.'),['neutral',true]);assert.deepEqual(await face('MARA','Where is the key?'),['focused',true]);assert.deepEqual(await face('MARA','I am sorry.'),['worried',true]);assert.deepEqual(await face('INES','Hello.'),['neutral',true]);
    // it never stops raining: even after many weather changes there is light rain
    assert.ok(await page.evaluate(()=>{let lo=1;const t0=WX.next,keep={...WX};for(let t=0;t<4000;t++){weatherTick(t0+t,1);lo=Math.min(lo,WX.rain)}Object.assign(WX,keep);return lo>=.45}),'always at least light rain');
    // talking: Mara never reaches for a person, lowers her arm while she speaks and keeps her mouth in view
    await page.evaluate(()=>{for(const id of PERSON_SPOTS)if(!Object.values(SCENES).some(s=>s.hotspots.some(h=>h.id===id)))throw Error('unknown person '+id)});
    const talk=(scene,id)=>page.evaluate(([scene,id])=>new Promise((ok,no)=>{
      restore({scene,inv:[],flags:{['visited_'+scene]:true}});
      setTimeout(()=>{try{const h=SCENES[scene].hotspots.find(h=>h.id===id),a=h.area?h.area():[h.x,h.y,h.w,h.h],q=cv.getBoundingClientRect();let max=0;const t0=performance.now();
        cv.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:q.left+(a[0]+a[2]/2)*q.width/W,clientY:q.top+(a[1]+a[3]/2)*q.height/H}));
        const tick=setInterval(()=>{max=Math.max(max,S.reach||0);if(dlgWrap.classList.contains('on')){clearInterval(tick);setTimeout(()=>{const r={max,reach:S.reach,yaw:Math.abs(Math.atan2(Math.sin(S.yaw),Math.cos(S.yaw)))};queue=[];dlgWrap.classList.remove('on');ok(r)},1000)}else if(performance.now()-t0>15000){clearInterval(tick);no(Error('no dialogue: '+id))}},16)}catch(e){no(e)}},400)}),[scene,id]);
    for(const [scene,id] of [['hall','okafor'],['street','tam'],['market','moth'],['chapel','nix']]){const r=await talk(scene,id);assert.equal(r.max,0,'no reaching for '+id);assert.ok(r.yaw<1,'Mara shows her face to '+id+' '+r.yaw)}
    const obj=await talk('street','sign');assert.ok(obj.max>.5&&obj.reach===0,'reaches for a thing, then lowers her arm '+JSON.stringify(obj));
    // nobody stands on a cat
    for(const [scene,flags,x,y] of [['street',{},368,439],['hall',{catGiven:true,okaforAsk:true},826,456],['roof',{catCalm:true},600,470]]){
      await page.evaluate(([scene,flags])=>restore({scene,inv:[],flags:{...flags,['visited_'+scene]:true}}),[scene,flags]);await page.waitForTimeout(500);
      const end=await page.evaluate(([x,y])=>planPath(S.hx,S.hy,x,y).pop(),[x,y]);assert.ok(Math.abs(end[0]-x)>18||Math.abs(end[1]-y)>8,'keeps clear of the cat in '+scene+' '+end)}
    // the original drawing stays available in Options
    await page.evaluate(()=>{OPT.cinematic=false;applyOpt();restore({scene:'street',inv:[],flags:{visited_street:true}})});await page.waitForTimeout(600);
    // the intro: every shot renders, a click goes to the next shot, SKIP ends it
    await page.evaluate(()=>{OPT.cinematic=true;applyOpt();CUT.intro()});
    const shotsN=await page.evaluate(()=>CS.frames.length);assert.ok(shotsN>=15);
    for(let i=0;i<shotsN-1;i++){
      await page.evaluate(()=>{CS.start=performance.now()/1000-CS.frames[CS.i].dur*.4});await page.waitForTimeout(150);
      assert.equal(await page.evaluate(()=>CS.i),i,'shot '+i+' is showing');
      const spread=await page.evaluate(()=>{const c=document.getElementById('stage'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let hi=0;for(let i=0;i<d.length;i+=4*97)hi=Math.max(hi,d[i],d[i+1],d[i+2]);return hi});assert.ok(spread>60,'intro shot '+i+' is visible');
      if(shots)await page.screenshot({path:path.join(shots,'intro-'+String(i).padStart(2,'0')+'.jpg'),quality:78});
      await page.mouse.click(640,300);await page.waitForTimeout(60);
    }
    await page.click('#skip');await page.waitForTimeout(100);assert.ok(await page.evaluate(()=>!CS),'SKIP ends the intro');
    assert.deepEqual(errors,[],'page errors');
    console.log('Scenes OK:',ids.length,'scenes render without errors.');
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
