import vm from 'node:vm';
import assert from 'node:assert/strict';
import html from '../cloudflare/atelier.mjs';
import {digitizationCoreSource} from '../cloudflare/digitization-core.mjs';
import {exactCalibration59Source} from '../cloudflare/digitization-precision59.mjs';
const a=html.indexOf('const FormRaster33=(()=>{'),b=html.indexOf('\n})();',a);
const {H,calibrate,stable,exact,snap}=vm.runInNewContext(digitizationCoreSource+'\n'+exactCalibration59Source+'\n'+html.slice(a,b+6)+';({H:FormRaster33.homography,calibrate:digital38Calibration,stable:digital53StableCorners,exact:digital59ExactCalibration,snap:digital59SnapControlNodes})');
const trueRef=[{x:40,y:80},{x:240,y:81},{x:241,y:280},{x:39,y:279}],seen=trueRef.map((p,i)=>({x:p.x+[.35,-.4,.45,-.3][i],y:p.y+[-.25,.25,-.2,.35][i]}));
const trueH=H(trueRef,5,5),base=H(stable(seen,1.2).p,5,5),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const legs=[[{x:310,y:100},{x:640,y:100}],[{x:320,y:125},{x:320,y:600}],[{x:380,y:160},{x:620,y:540}]];
for(const scale of [1,2,4,5.5]){
 const controls=legs.map(p=>({p,known:dist(trueH(p[0]),trueH(p[1]))*scale}));
 const before=calibrate(base,seen,controls,String(scale),true),result=exact(H,base,seen,5,5,controls,String(scale),true,1.2,calibrate,stable);
 console.log('scale',scale,'before mm',Math.abs(before.error)*10,'after mm',result.quality.residualMm59,'corner adjustment',result.quality.adjustedCorners59);
 assert(result.quality.ok&&result.quality.exactControls59);assert(result.quality.residualMm59<=.000001);assert.equal(result.quality.outputFactor,scale);
 // The calibration rectangle retains exactly the user-entered dimensions.
 const corners=result.quality.adjustedCorners59||stable(seen,1.2).p;
 for(let i=0;i<4;i++){assert(dist(corners[i],seen[i])<1.200001);assert(Math.abs(dist(result.H(corners[i]),result.H(corners[(i+1)%4]))-5)<1e-9)}
 for(const c of controls)assert(Math.abs(dist(result.H(c.p[0]),result.H(c.p[1]))*scale-c.known)<1e-7);
 const no=exact(H,base,seen,5,5,controls,String(scale),false,1.2,calibrate,stable);assert(no.quality.ok&&no.quality.exactControls59&&no.quality.outputFactor===1);
 const bad=exact(H,base,seen,5,5,[{...controls[0],known:controls[0].known*1.4},...controls.slice(1)],String(scale),true,1.2,calibrate,stable);assert.equal(bad.H,base);assert(!bad.quality.exactControls59&&!bad.quality.ok);
}
const control=[{p:legs[0],known:dist(trueH(legs[0][0]),trueH(legs[0][1]))*4}];
assert(exact(H,base,seen,5,5,control,'4',true,1.2,calibrate,stable).quality.exactControls59);
const unknown=exact(H,base,seen,5,5,control,'unknown',true,1.2,calibrate,stable);assert(unknown.quality.exactControls59);
const off=exact(H,base,seen,5,5,[],'4',true,1.2,calibrate,stable);assert.equal(off.H,base);assert.equal(off.quality.outputFactor,4);
const duplicate=exact(H,base,seen,5,5,[control[0],control[0]],'4',true,1.2,calibrate,stable);assert.equal(duplicate.H,base);assert.equal(duplicate.quality.reason,'duplicate');
// Optional control marks snap to the unique existing CAD endpoint. An
// ambiguous pair of neighboring nodes is never silently selected.
const contour=[{x:300,y:100},{x:640,y:100},{x:640,y:600},{x:300,y:600}],c=[{p:[{x:300.5,y:100.4},{x:639.7,y:100.5}],known:34}];
const linked=snap(c,contour,[],2);assert.equal(linked[0].p[0].x,300);assert.equal(linked[0].p[1].x,640);
assert.equal(snap(c,contour,[{p:[{x:301,y:100}]}],2),null);
assert.equal(snap([{...c[0],p:[{x:350,y:100},c[0].p[1]]}],contour,[],2),null);
assert(html.includes('digital59ExactCalibration(R.homography')&&html.includes('digital59SnapControlNodes(controls,contour,marks')&&html.includes('El ajuste exacto verifica las medidas indicadas, no todas las dimensiones de la fotografía.'));
console.log('PASS exact constrained 1:1, 1:2, 1:4, custom factors; rectangle maintained; inconsistent controls rejected; CAD-node snapping and no-control identity.');
// Execute the real editor geometry/insert functions to confirm exactness
// remains after its native CAD import, translation and placement.
function part(x,y){const i=html.indexOf(x),j=html.indexOf(y,i);assert(i>=0&&j>i,x);return html.slice(i,j)}
function iife(x){const i=html.indexOf(x),j=html.indexOf('\n})();',i);assert(i>=0&&j>i,x);return html.slice(i,j+6)}
function fn(name){const i=html.indexOf('function '+name+'('),j=html.indexOf('\nfunction ',i+10);assert(i>=0&&j>i,name);return html.slice(i,j)+';\n'}
const pre="const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),cp=a=>({...a}),P=(x,y)=>({x,y}),add=(a,b)=>P(a.x+b.x,a.y+b.y),mul=(a,k)=>P(a.x*k,a.y*k),dot=(a,b)=>a.x*b.x+a.y*b.y,projection=(p,a,b)=>{let dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return {x:a.x+t*dx,y:a.y+t*dy}};\n";
const cad=pre+iife('const FormImport33=(()=>{')+';\n'+iife('const FormRaster33=(()=>{')+';\n'+part('const EPS=1e-6,cr=','function contour(o)')+part('function digital46JoinNodes','function digital58RefineCard')+';\n'+part('function splineSegments(','function splineSpeed(')+';\n'+fn('splinePolyline')+fn('splitSegments43')+fn('cadAt')+fn('geo')+fn('isSpline')+fn('w40Inside')+fn('gradeNearest26')+fn('import33Objects')+";let items=[],id=1,selected=new Set();const gradeSmartNodes210=()=>({anchors:[]}),saveNew=os=>items.push(...os),cadFit=()=>{},tell=()=>{},digital34TextFactory=()=>x=>x;";
const body=`
const ref0=FormRaster33.homography(trueRef,5,5);
const controls=[{p:[shape[0],shape[1]],known:FormRaster33.D(ref0(shape[0]),ref0(shape[1]))*4},{p:[shape[1],shape[2]],known:FormRaster33.D(ref0(shape[1]),ref0(shape[2]))*4}];
const baseMap=FormRaster33.homography(digital53StableCorners(seen,1.2).p,5,5);
const result=digital59ExactCalibration(FormRaster33.homography,baseMap,seen,5,5,controls,'4',true,1.2,digital38Calibration,digital53StableCorners);
const world=p=>{const q=result.H(p);return {x:q.x*result.quality.outputFactor,y:q.y*result.quality.outputFactor}};
const data=digital34Geometry(world,shape,[],result.quality,'Prueba','foto',{w:5,h:5,method:'automatic-drawn',scale:4,converted:true});
const pattern=digital34Insert(data);
({exact:result.quality.exactControls59,err:controls.map((c,i)=>Math.abs(FormRaster33.D(pattern.p[i],pattern.p[i+1])-c.known)*10),nodes:pattern.p.length});
`;
const insert=vm.runInNewContext(cad+digitizationCoreSource+'\n'+exactCalibration59Source+'\n'+body,{trueRef,seen,shape:contour});
assert(insert.exact&&insert.nodes===4,JSON.stringify(insert));assert(insert.err.every(v=>v<.000001),JSON.stringify(insert));console.log('PASS exact known dimensions survive CAD insertion, maximum error mm',Math.max(...insert.err));
