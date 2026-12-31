import assert from 'node:assert/strict';
import {digitizationCoreSource} from '../cloudflare/digitization-core.mjs';
const code=digitizationCoreSource.slice(digitizationCoreSource.indexOf('function polishJunctions('),digitizationCoreSource.indexOf('const rawVectors=vectors;'));
const {polishJunctions:polish,fairDraftedCurves:fair,restoreGuideRelief:restore,joinExteriorGuide:joinExterior}=await import('data:text/javascript;base64,'+Buffer.from(code+'\nexport {polishJunctions,fairDraftedCurves,restoreGuideRelief,joinExteriorGuide};').toString('base64'));
const point=(x,y)=>({x,y}),P=p=>p.map(([x,y])=>point(x,y)),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const poly=P([[100,50],[280,45],[350,95],[400,150],[440,210],[420,400],[150,420],[150,375],[125,375],[100,280]]);
const guide=P([[100,200],[433.3333333333333,200]]),lateral=P([[350,200],[335,360]]),branch=P([[160,70],[220,135],[270,175],[295,190],[315,199],[337,196],[350,200]]);
const unmodified=P([[165,300],[300,300]]);
const paths=[{p:guide,closed:false,curved:false},{p:lateral,closed:false,curved:false},{p:branch,closed:false,curved:true},{p:unmodified,closed:false,curved:false}];
for(const theta of [0,.72,Math.PI/2,2.1]){
 const transform=q=>point(q.x*Math.cos(theta)-q.y*Math.sin(theta)+500,q.x*Math.sin(theta)+q.y*Math.cos(theta)+500);
 const untransform=q=>point((q.x-500)*Math.cos(theta)+(q.y-500)*Math.sin(theta),-(q.x-500)*Math.sin(theta)+(q.y-500)*Math.cos(theta));
 const o=poly.map(transform),v=paths.map(q=>({...q,p:q.p.map(transform)})),z=polish(o,v,240);
 const outer=z.outline[4],endpoint=z.paths[0].p.at(-1),J=z.paths[1].p[0];
 const smoothed=fair(z.outline,z.paths,240),curve=smoothed.paths[2].p.map(untransform);
 assert(D(outer,o[4])<1e-8,'real exterior protrusion must not move');
 assert(D(endpoint,v[0].p.at(-1))<1e-8,'guide intersection remains in place');
 assert(D(z.paths[2].p.at(-1),J)<1e-7,'internal three traces share node');
 assert.deepEqual(z.paths[2],v[2],'original interior relief unchanged by junction repair');
 for(const q of branch.slice(-3))assert(curve.some(p=>D(p,q)<1e-7),'fairing preserves near-contact, crest, and final node');
 assert.equal(curve.at(-1).x.toFixed(7),'350.0000000');
 assert(curve.slice(0,-1).every(q=>q.y<200+1e-8),'no invented crossing');
 assert.deepEqual(z.paths[3],v[3],'unrelated trace unchanged');
 assert.deepEqual(z.outline.slice(5),o.slice(5),'real step and lower contour unchanged');
 assert.deepEqual(v[2].p,paths[2].p.map(transform),'input geometry not mutated');
}
const noLateral=polish(poly,[paths[0],paths[2],paths[3]],240);
assert.deepEqual(noLateral.paths[1],paths[2],'without lateral evidence do not fit a curve');
const trueCross={...paths[2],p:P([[160,70],[220,135],[270,175],[295,190],[315,217],[337,225],[350,200]])};
assert.deepEqual(polish(poly,[paths[0],paths[1],trueCross],240).paths[2],trueCross,'deep intentional crossing preserved');
const offsetGuide={...paths[0],p:P([[100,165],[410,165]])};
assert.deepEqual(polish(poly,[offsetGuide,paths[1],paths[2]],240).outline,poly,'no snapping distant contour corner');
const imperfect=paths.map((v,i)=>({...v,p:v.p.map((q,k)=>((i===2&&k===v.p.length-1)||(i===1&&k===0))?point(q.x,q.y+.4):q)}));
const aligned=polish(poly,imperfect,240);
assert(D(aligned.paths[2].p.at(-1),point(350,200))<1e-7,'only a confirmed tiny junction mismatch is aligned');
assert.deepEqual(aligned.paths[2].p.slice(0,-1),imperfect[2].p.slice(0,-1),'adjusting a junction never flattens earlier curve');
console.log('PASS preserved exterior corner, shared internal junction, preserved interior relief, rotation invariance, no edit of genuine crossing or notch');

// Check the exact native CAD spline implementation, rather than only
// testing the reconstructed polyline which the preview uses.
const {default:html}=await import('../cloudflare/atelier.mjs');
const {runInNewContext}=await import('node:vm');
const start=html.indexOf('function splineSegments('),end=html.indexOf('function splineSpeed(',start);
assert(start>=0&&end>start);
const spline=runInNewContext("const P=(x,y)=>({x,y}),sub=(a,b)=>P(a.x-b.x,a.y-b.y),add=(a,b)=>P(a.x+b.x,a.y+b.y),mul=(a,k)=>P(a.x*k,a.y*k),dot=(a,b)=>a.x*b.x+a.y*b.y;"+html.slice(start,end)+";({splineSegments,splineAt})");
const repaired=polish(poly,paths,240),corrected=fair(repaired.outline,repaired.paths,240),C=corrected.paths[2].p;
const samples=spline.splineSegments(C).flatMap(c=>Array.from({length:101},(_,i)=>spline.splineAt(c,i/100)));
assert(samples.every(p=>p.y<=200+1e-8),'native spline cannot cross the guide');
const crest=samples.filter(p=>p.x>325&&p.x<345).reduce((m,p)=>Math.min(m,p.y),Infinity);
assert(crest<197,'native curve retains true interior rise');
assert(samples.some(p=>p.x>310&&p.x<320&&p.y>198.8),'near-contact preserved');
assert(D(samples.at(-1),corrected.paths[1].p[0])<1e-8);
console.log('PASS exact editor Bézier spline: near-contact and rise preserved, no invented crossing');

// A downsampled raster skeleton can lose the rise where curve and guide
// overlap. Recover only the missing terminal span from an independent
// tracked ridge, validated in the original pixels.
const shortened={...paths[2],p:[...branch.slice(0,4),branch.at(-1)]};
const track={p:[...branch.slice(0,-1),point(365,185),point(380,180)],support:12,insideCount:1,nearEdge:0};
for(const angle of [0,.64,1.56,2.9]){
 const tr=q=>point(q.x*Math.cos(angle)-q.y*Math.sin(angle)+500,q.x*Math.sin(angle)+q.y*Math.cos(angle)+500);
 const o=poly.map(tr),v=[paths[0],paths[1],shortened,paths[3]].map(q=>({...q,p:q.p.map(tr)})),r={...track,p:track.p.map(tr)};
 const detected=restore(o,v,[r],240,()=>true);
 for(const q of branch.slice(-3))assert(detected[2].p.some(p=>D(p,tr(q))<1e-7),'restore both microfeature and real joint from ridge');
 assert.deepEqual(detected[0],v[0],'horizontal guide unchanged');assert.deepEqual(detected[1],v[1],'lateral path unchanged');
 assert.deepEqual(restore(o,v,[r],240,()=>false),v,'no evidence, no invented geometry');
 assert.deepEqual(restore(o,v,[{...r,support:1}],240,()=>true),v,'weak track cannot invent a rise');
 const restored=fair(o,detected,240);
 for(const q of branch.slice(-3))assert(restored.paths[2].p.some(p=>D(p,tr(q))<1e-7),'restored feature survives fairing');
 assert.deepEqual(restore(o,detected,[r],240,()=>true),detected,'no duplicate crest on repeated processing');
}
console.log('PASS downsampled lost relief recovery, photo evidence required, rotations and no duplicate feature');

 // Join the guide to the original exterior vertex without flattening
 // the independent interior relief or shifting the actual contour.
 for(const theta of [0,.72,Math.PI/2,2.1]){
  const tr=q=>point(q.x*Math.cos(theta)-q.y*Math.sin(theta)+500,q.x*Math.sin(theta)+q.y*Math.cos(theta)+500);
  const o=poly.map(tr),v=paths.map(q=>({...q,p:q.p.map(tr)})),z=joinExterior(o,v,240,()=>true);
  assert(D(z[0].p.at(-1),o[4])<1e-7,'exterior guide meets the real corner');
  assert(D(z[0].p[1],v[1].p[0])<1e-7,'interior shared junction retained');
  assert.deepEqual(z.slice(1),v.slice(1),'no interior relief or unrelated changes');
  assert.deepEqual(joinExterior(o,v,240,()=>false),v,'no source evidence, no modification');
 }
 console.log('PASS true exterior convergence, intact interior relief, rotation and source evidence');
