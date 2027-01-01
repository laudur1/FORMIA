import assert from 'node:assert/strict';
import html from '../cloudflare/atelier.mjs';
import {digital64ColorCard, digital64RefineCard,digital64RulerJunctions,digital64Draft} from '../cloudflare/digitization-general64.mjs';
const P=(x,y)=>({x,y}),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),poly=arr=>arr.map(a=>P(...a));
const outline=poly([[100,50],[290,45],[360,95],[409,155],[440,207],[420,400],[100,400],[100,200]]);
const guide=poly([[100,200],[350,200],[433,200]]);
for(const angle of [0,.57,Math.PI/2,2.2]){
 const tr=q=>P(q.x*Math.cos(angle)-q.y*Math.sin(angle)+500,q.x*Math.sin(angle)+q.y*Math.cos(angle)+300);
 const o=outline.map(tr),v=[{p:guide.map(tr),curved:false,closed:false},{p:poly([[200,300],[300,300]]).map(tr),curved:false,closed:false}];
 const z=digital64RulerJunctions(o,v,240,()=>true),J=tr(P(440,200));assert(D(z.outline[4],J)<1e-6,'corner moves onto stable ruler line, not ruler onto corner');assert(D(z.paths[0].p.at(-1),J)<1e-6);assert(D(z.paths[0].p[0],v[0].p[0])<1e-6);assert.deepEqual(z.outline.slice(0,4),o.slice(0,4));assert.deepEqual(z.outline.slice(5),o.slice(5));assert.deepEqual(z.paths[1],v[1]);assert.deepEqual(digital64RulerJunctions(o,v,240,()=>false),{outline:o,paths:v},'unsupported change forbidden');
}
console.log('PASS straight guide preserved regardless of direction, exact corner convergence, no unrelated changes.');
const w=720,h=610;
function raster(bg){const a=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++)a.set([...bg,255],i*4);return a}
function rectangle(a,x,y,W,H,rgb){for(let j=y;j<y+H;j++)for(let i=x;i<x+W;i++){let k=(j*w+i)*4;a.set([...rgb,255],k)}}
const src=html.slice(html.indexOf('function digital64ColorCard('),html.indexOf('// Fit four *material* edges',html.indexOf('function digital64ColorCard(')));
const a=html.indexOf('function digital64RulerJunctions('),b=html.indexOf("return {reason:'ok',kind,outline,paths:vectors,enhanced,limited,inkCount,strokeInset,excludedLabels,annotationRegions};",a);
const vectorSrc=html.slice(a,html.indexOf('\n}',b)+2);
const {digital40FindReference:detect,digital41Vectorize:vector}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n'+vectorSrc+'\nexport {digital40FindReference,digital41Vectorize}').toString('base64'));
for(const c of [[222,213,193],[175,202,220],[203,180,211],[114,173,145],[220,220,220]]){
 const r=raster([190,187,188]);rectangle(r,45,80,120,122,c);let q=detect(r,w,h);assert.equal(q.length,1,JSON.stringify(c));assert(q[0].p.every((p,i)=>D(p,poly([[45,80],[165,80],[165,202],[45,202]])[i])<5),JSON.stringify(q));
}
assert.equal(digital64ColorCard(raster([190,187,188]),w,h).length,0,'uniform background not a card');
const r=raster([60,65,78]),ref=poly([[40,70],[140,70],[140,170],[40,170]]);rectangle(r,40,70,100,100,[32,180,216]);rectangle(r,210,110,165,350,[247,245,236]);rectangle(r,475,155,160,340,[247,245,236]);
const v=vector(r,w,h,ref,55,'auto');assert.equal(v.reason,'ok',JSON.stringify({reason:v.reason}));assert.equal(v.outlines64.length,2);assert(v.outlines64.every(p=>p.length>=4));let xs=v.outlines64.map(p=>p.map(q=>q.x)).sort((a,b)=>Math.min(...a)-Math.min(...b));assert(Math.max(...xs[0])<Math.min(...xs[1]));
console.log('PASS multiple disjoint pieces and multicolour square detection, no fake full-page outline.');
const structural=[{p:poly([[100,100],[600,100]]),closed:false},{p:poly([[100,100],[100,500]]),closed:false},{p:poly([[600,100],[600,500]]),closed:false},{p:poly([[100,500],[600,500]]),closed:false},{p:poly([[150,350],[350,350],[420,310],[460,250]]),curved:true,closed:false}];
const clutter=Array.from({length:44},(_,i)=>({p:poly([[150+i*9,160],[155+i*9,165],[150+i*9,170],[145+i*9,165],[150+i*9,160]]),closed:true}));
const draft=digital64Draft([...structural,...clutter],[],160,()=>true);assert(draft.length>=4&&draft.length<10);assert(draft.some(p=>p.curved));
assert(html.includes('digital64ColorCard.toString()+\';\'+digital40FindReference.toString()')&&html.includes('digital64RulerJunctions.toString()')&&html.includes('const locks64=new Map()')&&html.includes('result.outlines64=result.outlines64.map')&&html.includes('(outlines64?digital64Insert:digital34Insert)'));
console.log('PASS structural geometry survives repeated compact annotation texture; actual worker and native insertion wiring.');
