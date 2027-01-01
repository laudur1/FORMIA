import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from '../cloudflare/atelier.mjs';
function section(a,b){const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert(i>=0&&j>i,[a,b]);return html.slice(i,j)}
const helpers=`const P=(x,y)=>({x,y}),cp=v=>JSON.parse(JSON.stringify(v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),add=(a,b)=>P(a.x+b.x,a.y+b.y),sub=(a,b)=>P(a.x-b.x,a.y-b.y),mul=(a,k)=>P(a.x*k,a.y*k),dot=(a,b)=>a.x*b.x+a.y*b.y,cr=(a,b)=>a.x*b.y-a.y*b.x,EPS=1e-6;const projection=(q,a,b)=>{const u=sub(b,a),n=dot(u,u),t=n?Math.max(0,Math.min(1,dot(sub(q,a),u)/n)):0;return add(a,mul(u,t))},edges=(p,i)=>[p[i],p[(i+1)%p.length]],bbox=p=>({x:Math.min(...p.map(q=>q.x)),X:Math.max(...p.map(q=>q.x)),y:Math.min(...p.map(q=>q.y)),Y:Math.max(...p.map(q=>q.y))}),center=p=>{const b=bbox(p);return P((b.x+b.X)/2,(b.y+b.Y)/2)},customStroke=o=>o?.strokeColor||null,planeDefaultStroke20={pieces:'#eef7ff',grading:'#f3abd0'};`;
const e=vm.runInNewContext(helpers+
section('function cadIntersect(','function cadSplitCurve(')+section('function w40Inside(','function w40Contain')+section('function xGrain(','function xSetGrain(')+section('function grainInside78(','function grainOwner78(')+section('function grain169Fit(','const grainChecks=')+section('function gradeColor61(','function gradeIndices210(')+section('function gradeSizeMeta28(','function gradeRenamedStage28(')+
'({P,dist,gradeCatalogRead61,gradeAlign61,gradeCatalogNext61,gradeCatalogStage61,gradeRecolor61,grainApply61,grainInside78,gradeAngle:grainAngle61})',{});
const {P,gradeCatalogRead61:read,gradeAlign61:align,gradeCatalogStage61:stage,gradeCatalogNext61:next,gradeRecolor61:recolor,grainApply61:grain}=e;
const J=x=>JSON.stringify(x),rect=(x,y,w,h)=>[P(x,y),P(x+w,y),P(x+w,y+h),P(x,y+h)],mk=(id,name,p,table)=>({id,t:'pattern',layer:'pieces',name,p,size:table?.base,grade58Table:table,grainAngle:90,industrial127:{size:table?.base,grainAngle:90}}),row=(name,color,side,dx,dy)=>({name,color,side,rules:{0:{x:dx,y:dy}},internal27:{'ref:7:center':{x:dx*2}}});
const front=mk(1,'Delantero',rect(0,0,20,50),{base:'M',targets:[row('S','#E462C7',-1,-1,2),row('L','#7BC62D',1,1,-2)]});
const back=mk(2,'Posterior',rect(40,0,24,55),{base:'40',targets:[row('36','#7BC62D',-1,-3,4),row('44','#E462C7',1,3,-4)],steps67:{0:{x:3,y:-4}}});
const ungraded=mk(3,'Bolsillo',rect(80,0,10,12)),unrelated={id:99,t:'line',p:[P(-1,-1),P(0,0)],strokeColor:'#345678'};
const copy=(o,id,t,p)=>({...o,id,layer:'grading',size:t.name,name:o.name+' · '+t.name,p,grade58Source:o.id,strokeColor:t.color,gradeProduction26:true,grade58Table:undefined,industrial127:{size:t.name,grainAngle:90}});
const fs=copy(front,10,front.grade58Table.targets[0],rect(1,0,18,48)),fl=copy(front,11,front.grade58Table.targets[1],rect(-1,0,22,52)),bs=copy(back,20,back.grade58Table.targets[0],rect(41,0,20,51)),bl=copy(back,21,back.grade58Table.targets[1],rect(39,0,28,59));
const seam={id:22,t:'seam',source:20,name:bs.name+' · Margen',p:rect(40,-1,22,53),allowances:[1,1,1,1]},dart={id:23,t:'dart',source:20,p:[P(45,51),P(46,41),P(47,51)]};
const scene=[front,back,ungraded,fs,fl,bs,bl,seam,dart,unrelated],snapshot=J(scene);
const cat=read(scene,back,{base:'M',targets:[]});assert.equal(cat.base,'M');assert.equal(J(cat.targets.map(t=>[t.name,t.color,t.side])),J([['S','#E462C7',-1],['L','#7BC62D',1]]));
const incoming=align(back,scene,cat,back.grade58Table);
assert.equal(incoming[0].priorSize28,'36');assert.equal(incoming[0].rules[0].x,-3);assert.equal(incoming[1].priorSize28,'44');assert.equal(incoming[1].rules[0].x,3);
assert.equal(incoming[0].internal27['ref:7:center'].x,-6,'do not copy the front measurements');
const activeTable={...back.grade58Table,targets:incoming.map(({priorSize28,...t})=>t)};
const activeCopies=scene.map(o=>o.id===20?{...o,size:'S',name:'Posterior · S',strokeColor:cat.targets[0].color}:o.id===21?{...o,size:'L',name:'Posterior · L',strokeColor:cat.targets[1].color}:o);
const synced=stage(activeCopies,back,activeTable,cat);
const get=(a,id)=>a.find(o=>o.id===id);
for(const [a,b] of [[10,20],[11,21]]){assert.equal(get(synced,a).size,get(synced,b).size);assert.equal(get(synced,a).strokeColor,get(synced,b).strokeColor)}
assert.equal(get(synced,1).size,get(synced,2).size);assert.equal(get(synced,1).strokeColor,get(synced,2).strokeColor);
assert.strictEqual(get(synced,20).p,bs.p);assert.strictEqual(get(synced,21).p,bl.p);assert.strictEqual(get(synced,23),dart);assert.strictEqual(get(synced,99),unrelated);assert.equal(get(synced,2).grade58Table.targets[0].rules[0].x,-3);
assert.equal(J(scene),snapshot,'staging does not mutate source');
const correctedLegacy=stage(scene,front,front.grade58Table,cat);
assert.equal(get(correctedLegacy,20).size,'S');assert.equal(get(correctedLegacy,21).size,'L');assert.equal(get(correctedLegacy,22).name,'Posterior · S · Margen');assert.equal(get(correctedLegacy,20).industrial127.size,'S');
assert.strictEqual(get(correctedLegacy,20).p,bs.p);assert.strictEqual(get(correctedLegacy,22).p,seam.p);assert.strictEqual(get(correctedLegacy,23),dart);
const renamed=cat.targets.map(t=>({...t,name:t.side<0?'Pequeña':'Grande'})),renamedCat=next('Mediana',cat.baseColor,renamed.map(t=>({t})));
const renamedScene=stage(correctedLegacy,get(correctedLegacy,1),get(correctedLegacy,1).grade58Table,renamedCat);
assert.equal(get(renamedScene,10).size,'Pequeña');assert.equal(get(renamedScene,20).size,'Pequeña');assert.equal(get(renamedScene,11).size,'Grande');assert.equal(get(renamedScene,2).size,'Mediana');
assert.equal(get(renamedScene,2).grade58Table.targets[0].rules[0].x,-3);
const added={...renamedCat,targets:[{name:'XS',color:'#123456',side:-2,slot61:'rank:-2'},...renamedCat.targets]};
const missing=stage(renamedScene,get(renamedScene,1),get(renamedScene,1).grade58Table,added);
assert.equal(get(missing,2).grade58Table.targets.length,2,'do not claim a size was graded without geometry');
const reopened=align(get(missing,2),missing,read(missing,get(missing,2),{base:'M',targets:[]}),get(missing,2).grade58Table);
assert.equal(reopened.length,3);assert.equal(reopened[0].name,'XS');assert.equal(reopened[0].rules[0].x,-6,'new size uses this piece’s own stored sequential increments');assert.equal(reopened[0].priorSize28,null);
const newEntry=align(ungraded,missing,added,{targets:[]});assert.equal(J(newEntry.map(t=>[t.name,t.color,t.side])),J(added.targets.map(t=>[t.name,t.color,t.side])));assert.equal(J(newEntry[0].rules),'{}');
const changed=recolor(renamedScene,[get(renamedScene,20)],'#3366cc');assert.equal(get(changed.items,10).strokeColor,'#3366cc');assert.equal(get(changed.items,20).strokeColor,'#3366cc');assert.equal(get(changed.items,2).grade58Table.targets[0].color,'#3366cc');assert.equal(recolor(renamedScene,[get(renamedScene,20)],cat.targets[1].color).error,true);
const reset=recolor(changed.items,[get(changed.items,20)],null,true);assert.equal(get(reset.items,10).strokeColor,get(reset.items,20).strokeColor);
const other=mk(500,'Otro plano',rect(0,0,8,8),{base:'42',targets:[row('40','#F28B2A',-1,-1,0)]});assert.equal(read([other],other,{targets:[]}).base,'42');
const marks=[{id:31,t:'grain',source:1,p:[P(10,23),P(10,27)],grainSpec:{angle:90,length:4}},{id:32,t:'grain',source:20,p:[P(51,23),P(51,27)],grainSpec:{angle:90,length:4}}];
const grainScene=[...correctedLegacy,...marks],before=J(grainScene);let id=1000;
const rotated=grain(grainScene,get(grainScene,20),marks[1],0,()=>id++);
for(const p of rotated.filter(o=>o.t==='pattern')){const g=rotated.filter(o=>o.t==='grain'&&o.source===p.id);assert.equal(g.length,1);assert.equal(p.grainAngle,0);assert.equal(p.industrial127.grainAngle,0);assert.equal(g[0].grainSpec.angle,0);assert(e.grainInside78(g[0],p.p));assert.strictEqual(p.p,get(grainScene,p.id).p);}
for(const m of marks)assert(Math.abs(get(rotated,m.id).grainSpec.length-4)<1e-8,'no change of symbol length if it fits');
assert.equal(get(rotated,32).gradeIndustrial26.base,2);assert.equal(get(rotated,32).gradeIndustrial26.origin,rotated.find(o=>o.t==='grain'&&o.source===2).id);
const diagonals=grain(rotated,get(rotated,1),get(rotated,31),45,()=>id++);assert(diagonals.filter(o=>o.t==='grain').every(o=>Math.abs(o.grainSpec.angle-45)<1e-8));assert.equal(J(grainScene),before);
assert.strictEqual(get(diagonals,23),dart);assert.strictEqual(get(diagonals,22).p,seam.p);
assert(html.includes('let linkedItems61=gradeCatalogStage61(staged.items,base,nextTable,shared61)'));
assert(html.includes('grainSync61(target.owner,g,angle)')&&html.includes('grainSync61(owner,n,angle)')&&html.includes('grainSync61(o,old,angle)')&&html.includes('if(grainChange61)grainSync61'));
assert(html.includes("function w41Contained(o,p,g=perf118ReadGeo(o))"));
console.log('PASS shared plane size order/labels/colours, legacy grade correspondence, distinct DX/DY, new sizes, rename/palette/reset, independent plane, untouched geometry and production marks, grain rotation from graded copy and base, lengths, marker identities and subsequent grading links.');
