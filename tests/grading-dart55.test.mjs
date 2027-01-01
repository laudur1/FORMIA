import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from '../cloudflare/atelier.mjs';
function section(a,b){let i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert(i>=0&&j>i,[a,b]);return html.slice(i,j)}
// Actual production and grading functions from the assembled application.
const helpers=`const P=(x,y)=>({x,y}),cp=v=>JSON.parse(JSON.stringify(v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),add=(a,b)=>P(a.x+b.x,a.y+b.y),sub=(a,b)=>P(a.x-b.x,a.y-b.y),mul=(a,k)=>P(a.x*k,a.y*k),dot=(a,b)=>a.x*b.x+a.y*b.y,cr=(a,b)=>a.x*b.y-a.y*b.x,EPS=1e-6,eq=(a,b)=>dist(a,b)<EPS;const projection=(q,a,b)=>{const u=sub(b,a),d=dot(u,u),t=d?Math.max(0,Math.min(1,dot(sub(q,a),u)/d)):0;return add(a,mul(u,t))},center=p=>mul(p.reduce(add,P(0,0)),1/p.length),sgnArea=p=>p.reduce((s,q,i)=>s+cr(q,p[(i+1)%p.length]),0)/2,visible84=o=>o.p.map((_,i)=>i);const validPoly=p=>p.length>=3&&Math.abs(sgnArea(p))>EPS;`;
const e=vm.runInNewContext(helpers+
section('function cadIntersect(','function cadSplitCurve(')+
section('function w40Inside(','function w40Contain')+
section('function w41Dia(','function w41DrawDrill(')+
section('function wDartCenter(','// V17: automatic dart notch')+
section('function gradeIndices210(','function gradeLinkIndex26')+
section('function gradeNearest26(','// Edit the label in place.')+
section('function gradeProtected210(','// Industrial grading controls:')+
`({P,dist,sub,add,gradeDartMove55,gradeDartRule55,gradeDartCenter55,gradeControls27,gradeRuleMap27,gradeBuild26,gradeMapper26,gradeProtected210,gradeSequential27,wDartCenter,w41DartDrill,valid:(links)=>new Map(gradeControls27(links).map(r=>[r.key,r]))})`,{});
const {P,dist,sub,add}=e,eq=(a,b,msg)=>assert(Math.abs(a-b)<1e-8,msg||a+' != '+b),pEq=(a,b)=>{eq(a.x,b.x);eq(a.y,b.y);};
const B={id:1,t:'pattern',name:'Pieza',p:[P(0,0),P(20,0),P(20,30),P(0,30)]};
const D={id:2,source:1,t:'dart',dartV16:true,dartCenter17:[.5,0],p:[P(8,30),P(10,20),P(12,30)],drillOffset41:1,drillDiameter41:.2};
const N={id:3,t:'notch',source:1,dartAuto:true,baseIndex:2,baseT:.6,depth:.3,width:0,p:[P(8,30),P(8,29.7)]};
const N2={...N,id:4,baseT:.4,p:[P(12,30),P(12,29.7)]};
const C={id:5,source:1,t:'circle',p:[P(10,10),P(11,10)]};
const links=[N,D,N2,C];const original=JSON.stringify({B,links});
const refs=e.gradeControls27(links);assert.deepEqual(Array.from(refs.filter(r=>r.id===2),r=>r.key),['ref:2:center','ref:2:1']);pEq(refs.find(r=>r.key==='ref:2:center').p,P(10,30));assert(!refs.some(r=>r.key==='ref:2:0'||r.key==='ref:2:2'));assert(refs.some(r=>r.key==='ref:5:center'));
const allowed=e.valid(links),old={'ref:2:0':{x:-1,y:2},'ref:2:2':{x:3},'ref:2:1':{y:1}};
const migrated=e.gradeRuleMap27(old,allowed);eq(migrated['ref:2:center'].x,1);eq(migrated['ref:2:center'].y,2);assert(!migrated['ref:2:0']);eq(migrated['ref:2:1'].y,1);
assert.equal(e.gradeRuleMap27({...old,'ref:2:center':{x:0}},allowed)['ref:2:center'].y,undefined);
for(const side of [-2,-1,1,2]){
 const q=B.p.map(p=>P(p.x*(1+side*.05),p.y)),piece={...B,id:100+side,p:q};
 const rules={'ref:2:center':{x:2*side,y:0},'ref:2:1':{x:-.5*side,y:1*side},'ref:5:center':{x:side,y:0}};
 let i=1000;const out=e.gradeBuild26(B,piece,links,()=>i++,[],null,{rules}),d=out.find(m=>m.t==='dart'),dr=e.w41DartDrill(d);
 pEq(d.p[0],P(8+2*side,30));pEq(d.p[2],P(12+2*side,30));pEq(d.p[1],P(10-.5*side,20+side));
 pEq(e.wDartCenter(d),P(10+2*side,30));eq(dist(d.p[0],d.p[2]),4);eq(dist(d.p[0],e.wDartCenter(d)),2);eq(dist(d.p[2],e.wDartCenter(d)),2);eq(dr.d,.2);eq(dist(dr.p,d.p[1]),1);
 for(const [index,origin] of [[0,3],[2,4]]){const mark=out.find(o=>o.gradeIndustrial26?.origin===origin);pEq(mark.p[0],d.p[index]);eq(dist(mark.p[0],mark.p[1]),.3);}
 pEq(out.find(m=>m.t==='circle').p[0],P(10+side,10));
 const offset=P(50,0),separated={...piece,p:q.map(p=>add(p,offset))},sep=e.gradeBuild26(B,separated,links,()=>i++,[],null,{rules,logical:q,frame:p=>add(p,offset)}).find(m=>m.t==='dart');
 for(let j=0;j<3;j++)pEq(sep.p[j],add(d.p[j],offset));
}
assert.equal(JSON.stringify({B,links}),original,'input pattern and production references remain unchanged');
// Automatic mapping under nonuniform contour deformation still preserves width.
const F=p=>P(1.2*p.x+3,.9*p.y-1),auto=e.gradeDartMove55(D,F,{},p=>p);
pEq(auto.center,F(P(10,30)));pEq(auto.p[1],F(D.p[1]));eq(dist(auto.p[0],auto.p[2]),4);
const moved=e.gradeDartMove55(D,p=>p,{'ref:2:center':{x:2,y:3}},p=>p);
pEq(moved.p[1],add(D.p[1],P(2,3)));
const partial=e.gradeDartMove55(D,p=>p,{'ref:2:center':{x:2,y:3},'ref:2:1':{y:-1}},p=>p);
pEq(partial.p[1],add(D.p[1],P(2,-1)));
// Rotation already present in original geometry is preserved; curved-base centre
// and even independently chosen apex motion do not change the intake.
for(const angle of [0,Math.PI/2,Math.PI/5])for(const curved of [false,true]){
 const rotate=p=>P(p.x*Math.cos(angle)-p.y*Math.sin(angle),p.x*Math.sin(angle)+p.y*Math.cos(angle)),d={...D,p:D.p.map(rotate),dartCenter17:curved?[.5,.08]:[.5,0]};
 const c=e.gradeDartCenter55(d),r=e.gradeDartMove55(d,F,{'ref:2:center':{x:2,y:-3},'ref:2:1':{x:4,y:1}},p=>p);
 pEq(r.center,add(c,P(2,-3)));pEq(r.p[0],add(d.p[0],P(2,-3)));pEq(r.p[2],add(d.p[2],P(2,-3)));pEq(r.p[1],add(d.p[1],P(4,1)));eq(dist(r.p[0],r.p[2]),4);
}
const contour={...B,p:[P(0,0),P(20,0),P(20,30),P(12,30),P(8,30),P(0,30)]};
assert.equal(e.gradeProtected210(contour,[D,N,N2]).size,0,'dart feet and automatic notches do not force extra editable contour controls');
for(const sign of [-1,1]){eq(e.gradeSequential27(2,1,sign),2*sign);eq(e.gradeSequential27(2,-1,sign)*-1,-2*sign);}
assert(html.includes("button.textContent=axis==='x'?(sign==='1'?'→':'←'):(sign==='1'?'↑':'↓')"));
assert(html.includes('if(changed)refresh();else refreshDirection27();'));
assert(!html.includes("button.textContent=axis.toUpperCase()+(sign==='1'?' (+)':' (−)')"));
console.log('PASS fixed 4 cm intake, centre/apex controls, opposite size directions, automatic/explicit grading, rotated and curved darts, legacy rules, notches/drills, separated layout, arrow UI, immutable originals.');
