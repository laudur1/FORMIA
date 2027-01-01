import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from '../cloudflare/atelier.mjs';
import {digitizationCoreSource} from '../cloudflare/digitization-core.mjs';
import {digitizationPrecision58Source} from '../cloudflare/digitization-precision58.mjs';
const start=html.indexOf('const FormRaster33=(()=>{'),end=html.indexOf('\n})();',start);
const {vector,refine,calibrate,H}=vm.runInNewContext(digitizationCoreSource+'\n'+digitizationPrecision58Source+'\n'+html.slice(start,end+6)+';({vector:digital41Vectorize,refine:digital58RefineGeometry,calibrate:digital38Calibration,H:FormRaster33.homography})');
const w=800,h=650,ref=[{x:45,y:80},{x:145,y:80},{x:145,y:180},{x:45,y:180}],rect=[{x:230,y:105},{x:625,y:105},{x:625,y:555},{x:230,y:555}];
const dist=(x,y,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a.x-t*dx,y-a.y-t*dy)};
const inside=(x,y,p)=>p.every((a,i)=>{const b=p[(i+1)%p.length];return (b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x)>=0});
function photo(kind,width,shape,card,guide=null){const data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const X=x+.5,Y=y+.5,shade=4*Math.sin(X/105)+3*Math.cos(Y/130);let v=kind==='paper'?(inside(X,Y,shape)?242:60):235;if(kind==='drawn'){const d=Math.min(...shape.map((a,i)=>dist(X,Y,a,shape[(i+1)%shape.length])));v-=Math.max(0,Math.min(1,width+.5-d))*160}if(guide){const d=dist(X,Y,guide[0],guide[1]);v-=Math.max(0,Math.min(1,1.5-d))*125}const c=inside(X,Y,card)?[33,150,210]:[v+shade,v+shade,v+shade];data.set([...c,255],(y*w+x)*4)}return data}
const dims=p=>[Math.max(...p.map(q=>q.x))-Math.min(...p.map(q=>q.x)),Math.max(...p.map(q=>q.y))-Math.min(...p.map(q=>q.y))];
const error=(p,expected)=>Math.max(...dims(p).map((x,i)=>Math.abs(x-expected[i])));
const H0=H(ref,5,5);let maxBefore=0,maxAfter=0;
for(const width of [1,2,3.5]){
 const data=photo('drawn',width,rect,ref),raw=vector(data,w,h,ref,55,'drawn');assert.equal(raw.reason,'ok');
 const fixed=refine(data,w,h,raw);assert.equal(fixed.precision58.supported,4);assert.equal(fixed.outline.length,raw.outline.length);
 for(const factor of [1,2,4]){
  const quality=calibrate(H0,ref,[],String(factor),true),map=p=>{let q=H0(p);return {x:q.x*quality.outputFactor,y:q.y*quality.outputFactor}},expected=[19.75*factor,22.5*factor];
  const before=error(raw.outline.map(map),expected),after=error(fixed.outline.map(map),expected);maxBefore=Math.max(maxBefore,before);maxAfter=Math.max(maxAfter,after);
  assert(after<.003,JSON.stringify({width,factor,before,after}));assert(after<before||before<.012);
 }
}
console.log('End-to-end rectangular drawn pattern 1:1, 1:2, 1:4 max absolute error (mm)',maxBefore*10,'->',maxAfter*10);
// True perspective with a known physical square, not a uniform image scaling.
// Measured shape coordinates are projected from an independent virtual plane.
const project=(x,y)=>{const den=1+.0005*x+.00025*y;return {x:(40+19*x+.35*y)/den,y:(55+.7*x+19*y)/den}};
const card=[project(0,0),project(5,0),project(5,5),project(0,5)],target=[project(10,3),project(32,3),project(32,25),project(10,25)];
const data=photo('drawn',2.4,target,card),raw=vector(data,w,h,card,55,'drawn');assert.equal(raw.reason,'ok');const fixed=refine(data,w,h,raw),hp=H(card,5,5);
const before=error(raw.outline.map(hp),[22,22]),after=error(fixed.outline.map(hp),[22,22]);console.log('Perspective source error (mm)',before*10,'->',after*10);
assert(after<.018&&after<before);
for(const k of [1,2,4])assert(error(fixed.outline.map(p=>{const q=hp(p);return{x:q.x*k,y:q.y*k}}),[22*k,22*k])<.075);
const cut=photo('paper',1,rect,ref),cutOriginal=vector(cut,w,h,ref,55,'paper');assert.equal(cutOriginal.reason,'ok');const cutFixed=refine(cut,w,h,cutOriginal);assert(error(cutFixed.outline,[395,450])<.6);
// Real construction guides remain attached and straight. No new path or
// contour node is invented, and unsupported blank pixels do not shift anything.
const internal=[{x:230,y:280},{x:625,y:280}],withGuide=photo('drawn',2,rect,ref,internal);
const idealized={reason:'ok',kind:'drawn',outline:rect.map((p,i)=>({x:p.x+(i===0||i===3?1:-1),y:p.y+(i<2?1:-1)})),paths:[{p:[{x:231,y:281},{x:624,y:281}],closed:false,curved:false}]};
const joined=refine(withGuide,w,h,idealized);assert.equal(joined.paths.length,1);assert.equal(joined.outline.length,4);const path=joined.paths[0].p;
assert(path.every(q=>Math.abs(q.y-280)<.35));for(const q of path)assert(Math.min(...joined.outline.map((a,i)=>dist(q.x,q.y,a,joined.outline[(i+1)%4])))<1e-7);
const blank=new Uint8ClampedArray(w*h*4).fill(235),unchanged=refine(blank,w,h,idealized);assert.equal(JSON.stringify(unchanged.outline),JSON.stringify(idealized.outline));assert.equal(JSON.stringify(unchanged.paths),JSON.stringify(idealized.paths));
assert(html.includes('await digital58RefineImageGeometry(image,result,Math.min(sx,sy))')&&html.includes('worker.postMessage({buffer:rgba.buffer,w,h,v,pixelStep},[rgba.buffer])'));
console.log('PASS perspective, calibrated factors, high-resolution ink centre, cut paper, guide junctions, unsupported edges, actual integration, transferred worker buffer.');
const {oldCard,cardRefine}=vm.runInNewContext(digitizationCoreSource+'\n'+digitizationPrecision58Source+';({oldCard:digital53RefineReference,cardRefine:digital58RefineCard})');
const rw=250,rh=240,cardPoints=[{x:45.3,y:80.6},{x:145.7,y:80.4},{x:145.8,y:180.2},{x:45.2,y:180.8}],rgb=new Uint8ClampedArray(rw*rh*4);
for(let y=0;y<rh;y++)for(let x=0;x<rw;x++){let n=0;for(let a=0;a<4;a++)for(let b=0;b<4;b++)if(inside(x+(a+.5)/4,y+(b+.5)/4,cardPoints))n++;const t=n/16;rgb.set([230*(1-t)+33*t,230*(1-t)+150*t,230*(1-t)+210*t,255],(y*rw+x)*4)}
const old=oldCard(rgb,rw,rh,cardPoints.map(p=>({x:p.x+1,y:p.y-1}))),next=cardRefine(rgb,rw,rh,old);assert(next?.nativeCard58);
const cornerErr=r=>Math.sqrt(r.p.reduce((s,q,i)=>s+(q.x-cardPoints[i].x)**2+(q.y-cardPoints[i].y)**2,0)/4);console.log('fractional card corners RMS px',cornerErr(old),'->',cornerErr(next));assert(cornerErr(next)<cornerErr(old));assert(cornerErr(next)<.25);
assert(html.includes('v=digital58RefineCard(rgba58,w,h,initial58)'));
assert.equal(cardRefine(new Uint8ClampedArray(rw*rh*4).fill(200),rw,rh,old),old);
