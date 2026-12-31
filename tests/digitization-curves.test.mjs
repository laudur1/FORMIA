import assert from 'node:assert/strict';
import {digitizationCoreSource} from '../cloudflare/digitization-core.mjs';
const code=digitizationCoreSource.slice(digitizationCoreSource.indexOf('function fairDraftedCurves('),digitizationCoreSource.indexOf('const rawVectors=vectors;'));
const {fairDraftedCurves:fair}=await import('data:text/javascript;base64,'+Buffer.from(code+'\nexport {fairDraftedCurves};').toString('base64'));
const P=(x,y)=>({x,y}),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const notch=P(383,134),joint=P(375,125),top=P(75,60),end=P(373,350);
const head=[top,...Array.from({length:11},(_,i)=>{let t=(i+1)/12;return P(75+300*t,60-135*t+200*t*t+(i%2?1.9:-1.9))}),joint];
const side=[notch,...Array.from({length:9},(_,i)=>{let t=(i+1)/10;return P(383-40*t+30*t*t+(i%2?1.7:-1.7),134+216*t)}),end];
const inner=Array.from({length:15},(_,i)=>{let t=i/14;return P(330-32*t+29*t*t+(i>0&&i<14?(i%2?1.75:-1.75):0),125+225*t)});
const outline=[...head,notch,...side.slice(1),P(75,350)];
const guide={p:[P(75,125),joint],closed:false,curved:false};
const V=[guide,{p:inner,closed:false,curved:true}];
const rough=p=>p.slice(1,-1).reduce((s,q,i)=>{const a=p[i],b=p[i+2];const u=P(q.x-a.x,q.y-a.y),v=P(b.x-q.x,b.y-q.y),angle=Math.atan2(u.x*v.y-u.y*v.x,u.x*v.x+u.y*v.y);return s+angle*angle},0);
for(const theta of [0,.62,1.4]){
 const transform=q=>P(q.x*Math.cos(theta)-q.y*Math.sin(theta)+500,q.x*Math.sin(theta)+q.y*Math.cos(theta)+500);
 const o=outline.map(transform),v=V.map(q=>({...q,p:q.p.map(transform)}));
 const z=fair(o,v,240);
 for(const q of [notch,joint,top,end,...guide.p,inner[0],inner.at(-1)]){
   const t=transform(q);assert(z.outline.concat(...z.paths.map(p=>p.p)).some(r=>D(r,t)<1e-7),'fixed geometric point');
 }
 assert(z.outline.some(q=>D(q,transform(notch))<1e-8),'genuine notch preserved');
 assert.deepEqual(z.paths[0],v[0],'straight guide untouched');
 assert(rough(z.paths[1].p)<rough(v[1].p)*.4,'curved inner seam has much less local waviness');
 assert.deepEqual(o,outline.map(transform),'input untouched');
}
console.log('PASS smooth curve, fixed endpoint and guide, authentic notch, rotation invariance');
