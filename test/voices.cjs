// Voice pack integrity: banks match their hashes, every cue is indexed inside its bank,
// and every spoken line in index.html has a take (so a text edit cannot silently lose its voice).
// Needs acorn + acorn-walk (see the workflow). Usage: node test/voices.cjs
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),os=require('node:os');
const root=path.join(__dirname,'..');
const {recordings,takeKey}=vm.runInNewContext(fs.readFileSync(path.join(root,'recordings.js'),'utf8')+';({recordings,takeKey})');
const cues=require('../tools/cues.json'),cast=require('../tools/cast.json');
let bytes=0;
const banks=recordings.files.map(([name,size,hash])=>{
  const d=fs.readFileSync(path.join(root,'sound',name));
  assert.equal(d.length,size,name+' size');
  assert.equal(crypto.createHash('sha256').update(d).digest('hex'),hash,name+' hash');
  bytes+=size;return d
});
assert.equal(recordings.count,cues.length);
for(const [id,who,line] of cues){
  assert.ok(cast[who],'cast entry for '+who);
  const r=recordings.index[takeKey(who,line)];
  assert.ok(r,'indexed: '+id);
  const [n,off,len]=r;
  assert.ok(off+len<=banks[n].length,'range inside bank: '+id);
  assert.equal(banks[n].toString('ascii',off,off+3),'ID3','take starts with ID3: '+id);
}
for(const w of new Set(cues.map(c=>c[1]))) assert.ok(recordings.previews[w],'preview for '+w);
// every spoken line in the game has a take
const tmp=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'nr-')),'lines.json');
execFileSync(process.execPath,[path.join(root,'tools','extract.cjs'),path.join(root,'index.html'),tmp],{stdio:'ignore'});
const lines=JSON.parse(fs.readFileSync(tmp,'utf8'));
const missing=lines.filter(l=>!recordings.index[takeKey(l.who,l.text)]);
assert.equal(missing.length,0,'unvoiced lines:\n'+missing.slice(0,12).map(l=>l.who+': '+l.text).join('\n'));
// the game references the pack and keeps working without it
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.ok(html.includes('<script src="recordings.js"></script>'));
assert.ok(/const REC=typeof recordings!=='undefined'\?recordings:null/.test(html));
console.log('Voice pack OK:',cues.length,'takes,',banks.length,'banks,',(bytes/1e6).toFixed(1),'MB,',Object.keys(recordings.previews).length,'voices; all',lines.length,'game lines voiced.');
