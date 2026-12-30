// One offline HTML file with the voice banks embedded (works from file://).
// Usage: node tools/portable.cjs [out.html]   (default: neon-requiem-portable.html)
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),out=process.argv[2]||path.join(root,'neon-requiem-portable.html');
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const rec=fs.readFileSync(path.join(root,'recordings.js'),'utf8');
const {files}=new Function(rec+';return recordings')();
const sounds={};for(const [name] of files) sounds[name]=fs.readFileSync(path.join(root,'sound',name)).toString('base64');
const tag='<script src="recordings.js"></script>';
if(!html.includes(tag)) throw Error('index.html does not load recordings.js');
// Icons and manifest stay relative; the game itself needs nothing else.
html=html.replace(tag,()=>'<script>const bundledSounds='+JSON.stringify(sounds)+';</script>\n<script>'+rec.replace(/<\/script/gi,'<\\/script')+'</script>');
const artTag=/<script src="artwork\.js[^"]*"><\/script>/;
if(!artTag.test(html)) throw Error('index.html does not load artwork.js');
html=html.replace(artTag,()=>'<script>'+fs.readFileSync(path.join(root,'artwork.js'),'utf8')+'</script>');
fs.writeFileSync(out,html);
console.log('Wrote',out,(fs.statSync(out).size/1e6).toFixed(1),'MB');
