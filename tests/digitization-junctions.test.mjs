import assert from 'node:assert/strict';
import {digitizationCoreSource} from '../cloudflare/digitization-core.mjs';
const code=digitizationCoreSource.slice(digitizationCoreSource.indexOf('function polishJunctions('),digitizationCoreSource.indexOf('const rawVectors=vectors;'));
const {polishJunctions:polish}=await import('data:text/javascript;base64,'+Buffer.from(code+'\nexport {polishJunctions};').toString('base64'));
const point=(x,y)=>({x,y}),P=p=>p.map(([x,y])=>point(x,y)),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const poly=P([[100,50],[280,45],[350,95],[400,150],[440,210],[420,400],[150,420],[150,375],[125,375],[100,280]]);
const guide=P([[100,200],[433.3333333333333,200]]),lateral=P([[350,200],[335,360]]),branch=P([[160,70],[220,135],[270,175],[295,190],[315,199],[337,196],[350,200]]);
const unmodified=P([[165,300],[300,300]]);
const paths=[{p:guide,closed:false,curved:false},{p:lateral,closed:false,curved:false},{p:branch,closed:false,curved:true},{p:unmodified,closed:false,curved:false}];
for(const theta of [0,.72,Math.PI/2,2.1]){
 const transform=q=>point(q.x*Math.cos(theta)-q.y*Math.sin(theta)+500,q.x*Math.sin(theta)+q.y*Math.cos(theta)+500);
 const untransform=q=>point((q.x-500)*Math.cos(theta)+(q.y-500)*Math.sin(theta),-(q.x-500)*Math.sin(theta)+(q.y-500)*Math.cos(theta));
 const o=poly.map(transform),v=paths.map(q=>({...q,p:q.p.map(transform)})),z=polish(o,v,240);
 const outer=z.outline[4],endpoint=z.paths[0].p.at(-1),J=z.paths[1].p[0],curve=z.paths[2].p.map(untransform);
 assert(D(outer,o[4])<1e-8,'real exterior protrusion must not move');
 assert(D(endpoint,v[0].p.at(-1))<1e-8,'guide intersection remains in place');
 assert(D(z.paths[2].p.at(-1),J)<1e-7,'internal three traces share node');
 assert(curve.length>branch.length,'smooth local tail sampled');
 const tail=curve.slice(3);
 assert(tail.slice(0,-1).every(q=>q.y<200),'no premature contact with guide');
 assert(tail.every((q,i)=>!i||q.y+1e-7>=tail[i-1].y),'no reversed bump in normal distance');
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
console.log('PASS preserved exterior corner, shared internal junction, monotone clean approach, rotation invariance, no edit of genuine crossing or notch');

// Check the exact native CAD spline implementation, rather than only
// testing the reconstructed polyline which the preview uses.
const {default:html}=await import('../cloudflare/atelier.mjs');
const {runInNewContext}=await import('node:vm');
const start=html.indexOf('function splineSegments('),end=html.indexOf('function splineSpeed(',start);
assert(start>=0&&end>start);
const spline=runInNewContext("const P=(x,y)=>({x,y}),sub=(a,b)=>P(a.x-b.x,a.y-b.y),add=(a,b)=>P(a.x+b.x,a.y+b.y),mul=(a,k)=>P(a.x*k,a.y*k),dot=(a,b)=>a.x*b.x+a.y*b.y;"+html.slice(start,end)+";({splineSegments,splineAt})");
const corrected=polish(poly,paths,240),C=corrected.paths[2].p;
const samples=spline.splineSegments(C).flatMap(c=>Array.from({length:101},(_,i)=>spline.splineAt(c,i/100)));
assert(samples.every(p=>p.y<=200+1e-8),'native spline cannot cross the guide');
assert(samples.every((p,i)=>!i||p.y+1e-8>=samples[i-1].y),'native spline reaches the junction without overshoot');
assert(D(samples.at(-1),corrected.paths[1].p[0])<1e-8);
console.log('PASS exact editor Bézier spline: no overshoot, no early crossing');
