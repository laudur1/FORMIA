import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from '../cloudflare/atelier.mjs';
function section(a,b){const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert(i>=0&&j>i,[a,b]);return html.slice(i,j)}
const h=section('function gradeSizeSigned62(','function gradeSequential27(');
const helpers=`const P=(x,y)=>({x,y}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),EPS=1e-6;`;
const e=vm.runInNewContext(helpers+h+section('function gradeIndices210(','// Production references of an extracted pattern.')+ '({P,gradeSizeSigned62,gradeSizeCell62,gradeSizeStep62,gradeWorldSize62,gradeDirection62,gradeOutward62,gradeMakePlan210,gradeDisplace210})',{});
const {P,gradeSizeSigned62:display,gradeSizeCell62:cell,gradeSizeStep62:step,gradeWorldSize62:world,gradeDirection62:dir,gradeOutward62:outward}=e;
for(const direction of [-1,1])for(const side of [-3,-2,-1,1,2,3]){
 const actual=direction*.3*side;
 assert.equal(display(actual,side),Math.abs(actual)*Math.sign(side));assert.equal(display(0,side),0);
 assert.equal(cell(actual,side,1),String(+(Math.abs(actual)*Math.sign(side)).toFixed(8)));
 for(const typed of [actual,-actual]){assert(Math.abs(step(typed,side,direction)-direction*.3)<1e-12);assert(Math.abs(world(typed,side,direction)-actual)<1e-12)}
}
assert.equal(cell(undefined,-1),'');assert.equal(cell(-3,1,2.54),'1.18110236');assert.equal(cell(3,-1,2.54),'-1.18110236');
assert.equal(dir(-1,1,[],0,'x',1),-1);assert.equal(dir(undefined,-.3,[],0,'x',1),-1);
assert.equal(dir(undefined,0,[{side:-1,rules:{0:{x:.3}}}],0,'x',1),-1);
assert.equal(dir(undefined,undefined,[{side:1,internal27:{'ref:1':{y:-.4}}}],'ref:1','y',1),-1);
assert.equal(dir(undefined,undefined,[],0,'x',-1),-1);
// Actual contour displacement, with outward direction on every corner.
const rect=[P(0,0),P(10,0),P(10,20),P(0,20)],bounds={x:0,X:10,y:0,Y:20};
for(const winding of [-1,1]){
 const p=winding===1?rect:[...rect].reverse(),plan=e.gradeMakePlan210(p,[0,1,2,3]);
 for(const side of [-2,-1,1,2]){
  const rules=Object.fromEntries(p.map((q,i)=>[i,{x:world(.3*Math.abs(side),side,outward(p,i,'x',winding,bounds)),y:world(.2*Math.abs(side),side,outward(p,i,'y',winding,bounds))}]));
  const result=e.gradeDisplace210(p,rules,plan),width=Math.max(...result.map(q=>q.x))-Math.min(...result.map(q=>q.x)),height=Math.max(...result.map(q=>q.y))-Math.min(...result.map(q=>q.y));
  assert(Math.abs(width-(10+.6*side))<1e-10);assert(Math.abs(height-(20+.4*side))<1e-10);
 }
}
const table=section('    let gradeInputs62=[];','    function renderTableState(){');
assert(table.includes('gradeSizeSigned62(rule.x,entry.side,U)')&&table.includes('gradeSizeSigned62(rule.y,entry.side,U)'));
assert(table.includes("if(input.validity.badInput)return;"));
assert(table.includes('gradeSizeStep62(input.valueAsNumber,entry.side,direction)*U'));
assert(table.includes('gradeSizeCell62(v,entry.side,U)'));
assert(!html.includes("locks.className='cadLocks'"));assert(!html.includes('side.append(locks,'));
assert(html.includes("panel.querySelector('#axis66Clear').onclick")&&html.includes("panel.querySelector('#axis86Clear').onclick"),'advanced axes and existing constraints retained');
assert(html.includes("active=Number(sign)===directionFor62(a);"));
// Exercise the production input handler with simulated numeric inputs and
// the app's actual displacement formulas. An explicitly selected left arrow
// must give P a +0.3 cm coordinate move while G has -0.3 cm, but P shows -0.3.
const body=section('        function applyEdit(a){','        i1.oninput=()=>applyEdit');
const run=(axis,direction,side,value,internal=false,bad=false,seq=true)=>{
 const k=internal?'ref:1':0,field=internal?'internal27':'rules';
 const targets=[-2,-1,1,2].map(side=>({side,[field]:{[k]:{x:0,y:0}}}));
 const entry=targets.find(t=>t.side===side),inputs=targets.map(entry=>({entry,x:{value:'0',validity:{badInput:false}},y:{value:'0',validity:{badInput:false}}}));
 const active=inputs.find(r=>r.entry===entry);active[axis].value=String(value);active[axis].valueAsNumber=value===''?NaN:Number(value);active[axis].validity.badInput=bad;
 const ctx={targets,entry,inputs,k,field,active,axis,direction,seq,internal,gradeSizeStep62:step,gradeSizeCell62:cell,gradeWorldSize62:world};
 vm.runInNewContext(`let point=k,gradeInputs62=inputs,i1=active.x,i2=active.y,realIdx=targets.indexOf(entry),activeRow=0,mode='cartesian',sequential=seq,U=1,directions27={},cleared=false;
 const getRule=(t,i)=>({...t[field][i]}),setRuleAxis=(t,i,r)=>t[field][i]=r,directionFor62=()=>direction;
 const distributeAxis27=(i,a,v)=>{for(const t of targets)t[field][i][a]=v*t.side};
 const automaticAxis27=(i,a)=>{cleared=true;for(const t of targets)delete t[field][i][a]};
 const internalPoint27=()=>internal,refreshDirection27=()=>{},redrawGrade210=()=>{},status=()=>{},pointLabel27=()=>'',panel={querySelector:()=>({value:''})};
 `+body+`\napplyEdit(axis);globalThis.cleared=cleared;`,ctx);
 return {targets,inputs,k,field,cleared:ctx.cleared};
};
for(const axis of ['x','y'])for(const direction of [-1,1])for(const side of [-1,1]){
 const r=run(axis,direction,side,.3);
 for(const t of r.targets)assert(Math.abs(t[r.field][r.k][axis]-.3*direction*t.side)<1e-12);
 for(const row of r.inputs.filter(r=>r.entry.side!==side))assert.equal(row[axis].value,cell(row.entry[r.field][r.k][axis],row.entry.side));
}
const auto=run('x',1,-1,'',true);assert(auto.cleared);assert(auto.inputs.every(r=>r.x.value===''));
const typing=run('x',1,-1,'',true,true);assert(!typing.cleared);
const individual=run('x',-1,1,.3,false,false,false);assert.equal(individual.targets.find(t=>t.side===1).rules[0].x,-.3);
// Side-list optimization: the actual stable-order path does not reinsert any
// rows when only selection or a label changes. It keeps their listeners.
const listSrc=section('function list(){','function identity161New(');
const objs=Array.from({length:5000},(_,id)=>({id,t:'line',name:'L'+id}));
let toggle=0,rename=0,insert=0;
const rows=objs.map(o=>({o,label:o.name,active:false,el:{classList:{toggle(){toggle++}},set textContent(v){rename++},get textContent(){return ''},get nextSibling(){return null},remove(){throw Error('unexpected removal')}}}));
const box={childElementCount:rows.length,firstChild:rows[0].el,insertBefore(){insert++}};
const selected=new Set([4999]);objs[200].name='Renombrado';
vm.runInNewContext('let perf122List={box,rows};const items=objs,$=()=>box;'+listSrc+';list();',{box,rows,objs,selected});
assert.equal(toggle,1);assert.equal(rename,1);assert.equal(insert,0);
console.log('PASS lower/upper signs, both directions, signed stored coordinates, exact smaller/larger rectangular geometry, existing arrows/axes, numeric edits and invalid/automatic fields, unchanged stable side-list DOM.');
