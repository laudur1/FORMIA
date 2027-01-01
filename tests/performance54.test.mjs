import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import html from '../cloudflare/atelier.mjs';
function section(s,a,b){let i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,[a,b]);return s.slice(i,j)}
// Exercise the actual assembled editor functions, not copies of the optimized code.
function editor(s){
 const base=`const P=(x,y)=>({x,y}),cp=v=>JSON.parse(JSON.stringify(v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),add=(a,b)=>P(a.x+b.x,a.y+b.y),sub=(a,b)=>P(a.x-b.x,a.y-b.y),mul=(p,n)=>P(p.x*n,p.y*n),dot=(a,b)=>a.x*b.x+a.y*b.y,cr=(a,b)=>a.x*b.y-a.y*b.x,EPS=1e-6,eq=(a,b)=>dist(a,b)<EPS;const bbox=p=>({x:Math.min(...p.map(q=>q.x)),X:Math.max(...p.map(q=>q.x)),y:Math.min(...p.map(q=>q.y)),Y:Math.max(...p.map(q=>q.y))});const projection=(q,a,b)=>{let u=sub(b,a),l=dot(u,u),t=l?Math.max(0,Math.min(1,dot(sub(q,a),u)/l)):0;return add(a,mul(u,t))};let items=[],drag=null,id=100000,selected=new Set();const customStroke=o=>o.ink||null,colorNew20=(o,c)=>({...o,ink:c});let unit='cm';const measure=x=>String(x),fmt=x=>String(x),w=800,h=600,z=10,cx=0,cy=0,panMargin=0,hidden=new Set(),colors={construction:'#abc'},planeDefaultStroke20=colors,lineStrokeColor=null,screen=p=>P(w/2+p.x*z,h/2-p.y*z),grading58=null,locked84=()=>false,visible84=o=>o.userNodes84||o.p.map((_,i)=>i),center=p=>P(0,0);let calls=[],industrial131Draft=null;const g=new Proxy({}, {get(t,k){return (...a)=>calls.push([k,...a])},set(t,k,v){calls.push([k,v]);return true}});`;
 const code=base+section(s,'function arc(p){','// V16: workflows')+section(s,'function cadIntersect(','function cadSplitCurve(')+section(s,'function wIntegrate(','function wMeasure(')+section(s,'function isSpline(','function splitHit43(')+section(s,'function splineParam(','function line(a,b,col')+section(s,'function line(a,b,col','let unlock84=null')+section(s,'function perf120Bounds(a){','function perf120ReadBounds(')+section(s,'let crossSignature=null','function xAllowed(')+section(s,'function industrial131Point(','function industrial131Anchor(')+section(s,s.includes('function perf54PatternLookup(')?'function perf54PatternLookup(':'function industrial131Draw(','function planning137(')+`
  const arr=(n,f)=>Array.from({length:n},(_,i)=>f(i));const segment=(a,b)=>({a,b,x:Math.min(a.x,b.x),X:Math.max(a.x,b.x),y:Math.min(a.y,b.y),Y:Math.max(a.y,b.y)});
  const refPair=(A,B)=>{let meets=[],overlaps=[];for(let a of A.ss)for(let b of B.ss){if(a.X<b.x-EPS||b.X<a.x-EPS||a.Y<b.y-EPS||b.Y<a.y-EPS)continue;let p=crossMeet(a,b);if(p)meets.push(p);else{let o=crossOverlap(a,b);if(o){meets.push(...o);overlaps.push(o)}else for(const p of [a.a,a.b])if(eq(p,b.a)||eq(p,b.b))meets.push(p)}}return{meets,overlaps}};
  const refSelf=o=>{const a=geo(o),ss=crossSegments(o,a),self=[];for(let k=0;k<ss.length;k++)for(let l=k+2;l<ss.length;l++){if(a.closed&&k===0&&l===ss.length-1)continue;let p=crossMeet(ss[k],ss[l]);if(p)self.push(p)}return self};
  const nearestReference=(o,q)=>{let p=splineParam(o);if(!p)return null;let best=null,N=p.segments.length;for(let [i,c] of p.segments.entries()){let f=t=>splineAt(c,t),offer=t=>{let v=f(t),d=dist(q,v);if(!best||d<best.d)best={o,p,t:(i+t)/N,d,q:v}};const M=24,ds=Array.from({length:M+1},(_,j)=>dist(q,f(j/M)));offer(0);offer(1);for(let j=1;j<M;j++)if(ds[j]<=ds[j-1]&&ds[j]<=ds[j+1]){let lo=(j-1)/M,hi=(j+1)/M;for(let k=0;k<45;k++){let a=(2*lo+hi)/3,b=(lo+2*hi)/3;if(dist(q,f(a))<=dist(q,f(b)))hi=b;else lo=a}offer((lo+hi)/2)}}return best};
  const readLength=o=>typeof perf54ReadLength==='function'?perf54ReadLength(o):length(o);const readScreen=(ps,r)=>typeof perf54ScreenNodes==='function'?perf54ScreenNodes(ps,r):ps.reduce((out,p)=>{if(!out.some(v=>dist(v,p)<r))out.push(p);return out},[]);
  ({P,geo,length,splineNearest,nearestReference,readLength,perf118ReadGeo,perf118CrossShape,perf118CrossPair,refPair,refSelf,readScreen,segment,arr,draw(o){calls=[];draw(o);return calls},sync(os){items=os;drag=null;id=100000;selected=new Set();crossSignature=null;appendInfo=null;perf118CrossShapes=new Map();perf118CrossPairs=new Map();syncCrossNodes();return items.filter(o=>o.autoCrossV38)},mutate(os){items=os;syncCrossNodes();return items.filter(o=>o.autoCrossV38)},industrial(os){items=os;calls=[];industrial131Draw();industrial132Draw();return calls},notes(os,o){items=os;return industrial132Notes(o)}})`;
 return vm.runInNewContext(code,{});
}
const e=editor(html),J=x=>JSON.stringify(x);
const circle=(id,cx,cy,n,r=30)=>({id,t:'pattern',layer:'pieces',p:e.arr(n,i=>e.P(cx+r*Math.cos(i*2*Math.PI/n),cy+r*Math.sin(i*2*Math.PI/n)))});
const A=circle(1,0,0,900),B=circle(2,25,0,760),C=circle(3,0,0,240,30),D={id:4,t:'poly',layer:'construction',p:e.arr(300,i=>e.P(i/3,Math.sin(i*.13)*20))};
for(const [a,b] of [[A,B],[C,C],[A,D],[D,B]]){
 const u=e.perf118CrossShape(a),v=e.perf118CrossShape(b);assert.equal(J(e.perf118CrossPair(u,v)),J(e.refPair(u,v)),'same intersections, duplicates, overlap and order');
 assert.equal(J(u.self),J(e.refSelf(a)),'same self-intersections');
}
const dense={ss:e.arr(100,i=>e.segment(e.P(-10,i/1000),e.P(10,i/1000)))},edge={ss:e.arr(80,i=>e.segment(e.P(0,-1),e.P(0,1+i/1000)))};
assert.equal(J(e.perf118CrossPair(dense,edge)),J(e.refPair(dense,edge)));
const tol={ss:e.arr(60,i=>e.segment(e.P(i,0),e.P(i+1,0)))},touch={ss:[e.segment(e.P(20+1+0.5e-6,0),e.P(21+0.5e-6,1))]};
assert.equal(J(e.perf118CrossPair(touch,tol)),J(e.refPair(touch,tol)),'EPS and endpoint ordering');
const curve={id:5,t:'curve',layer:'construction',splineV22:true,splineV24:true,p:e.arr(30,i=>e.P(i*.45,Math.sin(i*.3)*3))};
function exact(o){assert.equal(J(e.perf118ReadGeo(o)),J(e.geo(o)));assert.equal(e.readLength(o),e.length(o))}
exact(curve);exact(curve);curve.p[8].y+=2.3;exact(curve);curve.splineV24=false;exact(curve);
curve.splitHandles43=e.arr(curve.p.length-1,()=>[.3,0,.7,0]);exact(curve);curve.splitHandles43[5][1]=.8;exact(curve);curve.p=curve.p.map(p=>({...p}));exact(curve);
for(const o of [{t:'circle',p:[e.P(0,0),e.P(4,5)]},{t:'arc',p:[e.P(0,0),e.P(2,4),e.P(5,0)]},{t:'ellipse',p:[e.P(0,0),e.P(9,6)]}]){exact(o);o.p[1].x+=3;exact(o)}
const screen=e.arr(1500,i=>e.P(Math.sin(i*.6)*800+i/3,Math.cos(i*.2)*550));screen.push(e.P(0,0),e.P(12,0),e.P(12-1e-8,0),e.P(-12,0));
const expected=[];for(const p of screen)if(!expected.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<12))expected.push(p);assert.equal(J(e.readScreen(screen,12)),J(expected));
for(const q of [e.P(-100,2),e.P(100,50),...curve.p,...e.arr(25,i=>e.P(i*.53,Math.sin(i)*12))])assert.equal(J(e.splineNearest(curve,q)),J(e.nearestReference(curve,q)),'exact nearest location, tie order and parameter');
const originalDraw=e.draw(curve);assert(originalDraw.some(v=>v[0]==='bezierCurveTo'),'native Bezier rendering preserved');
const markBase={id:80,t:'pattern',p:[e.P(0,0),e.P(10,0),e.P(10,10),e.P(0,10)],industrial127:{match131:[{edge:0,n:4,t:.5,kind:'1',code:'M'}],printNotes132:true,notes:'Prueba'}},markGrade={...markBase,id:81,grade58Source:80,industrial127:null},markNested={...markGrade,id:82,grade58Source:81},markMissing={...markGrade,id:83,grade58Source:999};
assert.equal(J(e.notes([markBase,markGrade,markNested],markNested)),J(markBase.industrial127));assert.equal(e.notes([markMissing],markMissing),null);
assert(e.industrial([markBase,markGrade,markNested]).filter(v=>v[0]==='fillText'&&v[1]==='M').length===3);
const results=e.sync([A,B,D]);assert(results.length>0);B.p=B.p.map(q=>e.P(q.x+15,q.y));assert.notEqual(J(e.mutate([A,B,D,...results])),J(results),'recalculates committed intersections after edits');
// Isolate the real persistence methods with an in-memory storage adapter.
// No user accounts or API requests are involved.
const worker=fs.readFileSync(new URL('../cloudflare/worker.mjs',import.meta.url),'utf8'),methods=section(worker,'load(){const rows=',' async handle(req)');
const State=vm.runInNewContext('class State{'+methods+'};State');
let rows=new Map(),transactions=0,writes=0,fail=false;
const sql={exec(q,...args){if(q.startsWith('SELECT'))return{toArray:()=>[...rows].sort((a,b)=>a[0]-b[0]).map(([idx,data])=>({idx,data}))};if(q.startsWith('INSERT')){writes++;rows.set(args[0],args[1])}else if(q.startsWith('DELETE'))for(const k of rows.keys())if(k>=args[0])rows.delete(k)}};
const state=new State();state.api={initial:()=>({users:{}})};state.ctx={storage:{sql,transactionSync:f=>{transactions++;if(fail)throw Error('failed');return f()}}};
let data=state.load();state.save(data);assert.equal(transactions,1);const old=transactions;
data=state.load();state.save(data);assert.equal(transactions,old,'unchanged state does not write or start a transaction');
data.users.a={notes:'🪡'.repeat(20000)};state.save(data);assert.equal(transactions,old+1);assert.equal(J(state.load()),J(data));
data.users.a.notes='test';fail=true;assert.throws(()=>state.save(data));fail=false;state.save(data);assert.equal(J(state.load()),J(data),'failed transaction retried');
for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(!m[1].includes('src=')&&!m[1].includes('application/json')&&!m[1].includes('type="module"'))new vm.Script(m[2]);}
console.log('PASS exact intersections, overlaps, ordering, native raster/length invalidation, selected-node spacing, edited nodes and storage semantics; assembled scripts parse.');
export {editor};
