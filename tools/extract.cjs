// Collect every spoken line from the game's script: [WHO,text] pairs, say/choose calls,
// M_/P_ quips and hotspot look texts (read aloud by MARA). Usage: node extract.cjs index.html out.json
'use strict';
const fs=require('fs'),acorn=require('acorn'),walk=require('acorn-walk');
const html=fs.readFileSync(process.argv[2],'utf8');
const a=html.indexOf('<script>'),b=html.lastIndexOf('</script>');
const src=html.slice(a+8,b);
const ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'script'});
const WHO=/^[A-Z][A-Z .'’ÉÈ\-]{1,30}$/;
const out=new Map(),dyn=[];
function str(n){
  if(!n)return null;
  if(n.type==='Literal'&&typeof n.value==='string')return [n.value];
  if(n.type==='TemplateLiteral'&&n.expressions.length===0)return [n.quasis[0].value.cooked];
  if(n.type==='ConditionalExpression'){const x=str(n.consequent),y=str(n.alternate);return x&&y?[...x,...y]:(x||y)}
  if(n.type==='LogicalExpression'){const x=str(n.left),y=str(n.right);return x&&y?[...x,...y]:(x||y)}
  if(n.type==='MemberExpression'&&n.object.type==='ArrayExpression'){const r=[];for(const e of n.object.elements){const v=str(e);if(v)r.push(...v)}return r.length?r:null}
  if(n.type==='ArrowFunctionExpression'&&n.expression)return str(n.body);
  if(n.type==='ArrowFunctionExpression'||n.type==='FunctionExpression'){const r=[];walk.simple(n.body,{ReturnStatement(q){const v=str(q.argument);if(v)r.push(...v)}});return r.length?r:null}
  return null
}
function add(who,texts,where){
  if(!texts)return;
  for(const t of texts){ if(!t||!/[A-Za-z]/.test(t))continue; const k=who+'|'+t; if(!out.has(k))out.set(k,{who,text:t,where}) }
}
walk.full(ast,n=>{
  if(n.type==='ArrayExpression'&&n.elements.length===2){
    const w=n.elements[0];
    if(w&&w.type==='Literal'&&typeof w.value==='string'&&WHO.test(w.value)){
      const t=str(n.elements[1]);
      if(t)add(w.value,t,n.start);else if(n.elements[1]&&n.elements[1].type==='TemplateLiteral')dyn.push(src.slice(n.start,n.end))
    }
  }
  if(n.type==='CallExpression'&&n.callee.type==='Identifier'){
    const f=n.callee.name,A=n.arguments;
    if((f==='say'||f==='choose')&&A[0]&&A[0].type==='Literal'&&WHO.test(A[0].value)){
      const t=str(A[1]); if(t)add(A[0].value,t,n.start); else dyn.push(src.slice(n.start,Math.min(n.end,n.start+160)))
    }
    if(f==='M_'||f==='P_'){const t=str(A[0]);add(f==='M_'?'MARA':'PIXEL',t,n.start)}
    if(f==='extra'&&A[1]&&A[1].type==='ArrayExpression'){
      for(const e of A[1].elements){ if(e&&e.type==='ArrayExpression'&&e.elements[8]) add('MARA',str(e.elements[8]),e.start) }
    }
  }
  if(n.type==='Property'&&n.key&&(n.key.name==='look'||n.key.value==='look')){ add('MARA',str(n.value),n.start) }
});
// say(WHO, ident): resolve assignments to ident, or call sites when ident is a parameter.
walk.fullAncestor(ast,(n,_,anc)=>{
  if(n.type!=='CallExpression'||n.callee.type!=='Identifier'||!['say','choose'].includes(n.callee.name))return;
  const A=n.arguments; if(!(A[0]&&A[0].type==='Literal'&&WHO.test(A[0].value)&&A[1]&&A[1].type==='Identifier'))return;
  const id=A[1].name,who=A[0].value;
  for(let i=anc.length-2;i>=0;i--){const f=anc[i]; if(!/Function/.test(f.type))continue;
    const pi=f.params.findIndex(q=>q.type==='Identifier'&&q.name===id);
    if(pi<0){ walk.simple(f.body,{AssignmentExpression(q){if(q.left.type==='Identifier'&&q.left.name===id)add(who,str(q.right),q.start)},VariableDeclarator(q){if(q.id.name===id)add(who,str(q.init),q.start)}}); break }
    const p=anc[i-1]; const fname=p&&p.type==='VariableDeclarator'?p.id.name:null; if(!fname)break;
    walk.simple(ast,{CallExpression(q){if(q.callee.type==='Identifier'&&q.callee.name===fname)add(who,str(q.arguments[pi]),q.start)}}); break }
});
walk.simple(ast,{VariableDeclarator(q){ if(q.id.name==='ITEMDESC'&&q.init.type==='ObjectExpression') for(const p of q.init.properties) add('MARA',str(p.value),p.start) }});
// Cutscene narration: captions and title cards, keyed the way the game builds them at runtime.
walk.simple(ast,{ObjectExpression(q){
  const cap=q.properties.find(p=>p.key&&p.key.name==='caption'), dr=q.properties.find(p=>p.key&&p.key.name==='draw'), du=q.properties.find(p=>p.key&&p.key.name==='dur');
  if(!du)return;
  if(cap){add('NARRATOR',str(cap.value),q.start);return}
  if(dr){const t=cardText(src.slice(dr.value.start,dr.value.end)); if(t)add('NARRATOR',[t],q.start)}
}});
function cardText(code){const m=/titleCard\(p,\[([^\]]*)\]/.exec(code); if(!m)return null; const r=[]; m[1].replace(/'((?:\\'|[^'])*)'/g,(_,x)=>r.push(x.replace(/\\'/g,"'"))); return r.join(' / ')||null}
const rows=[...out.values()];
fs.writeFileSync(process.argv[3],JSON.stringify(rows,null,0));
const c={};for(const r of rows)c[r.who]=(c[r.who]||0)+1;
console.log(rows.length,'lines',JSON.stringify(c));
console.log('dynamic/unresolved',dyn.length);dyn.slice(0,40).forEach(d=>console.log('  ',d.replace(/\s+/g,' ').slice(0,150)));
console.log('chars',rows.reduce((s,r)=>s+r.text.length,0));
