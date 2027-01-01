import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from '../cloudflare/atelier.mjs';
import {digitizationCoreSource} from '../cloudflare/digitization-core.mjs';
const a=html.indexOf('const FormRaster33=(()=>{'),b=html.indexOf('\n})();',a);
const {digital53RefineReference:refine,digital53StableCorners:stable,digital53CalibrationRisk:risk,digital38Calibration:calibrate,H}=vm.runInNewContext(digitizationCoreSource+'\n'+html.slice(a,b+6)+';({digital53RefineReference,digital53StableCorners,digital53CalibrationRisk,digital38Calibration,H:FormRaster33.homography})');
const W=580,V=480,rectangle=[{x:90,y:100},{x:270,y:100},{x:270,y:280},{x:90,y:280}],tilted=[{x:120,y:110},{x:290,y:145},{x:256,y:310},{x:86,y:275}],perspective=[{x:95,y:95},{x:300,y:117},{x:278,y:292},{x:108,y:276}];
function photo(ref,shadow=false,blank=false){
 const p=new Uint8ClampedArray(W*V*4);
 const inside=(x,y,Q)=>Q.every((q,i)=>(Q[(i+1)%4].x-q.x)*(y-q.y)-(Q[(i+1)%4].y-q.y)*(x-q.x)>=0);
 for(let y=0;y<V;y++)for(let x=0;x<W;x++){
  const light=7*Math.sin(x/60)+4*Math.cos(y/40),is=!blank&&inside(x+.5,y+.5,ref),sh=shadow&&inside(x+.5-4,y+.5-7,ref);
  const c=is?[216+light,194+light,153+light,255]:sh?[122+light,125+light,129+light,255]:[177+light,179+light,184+light,255];
  p.set(c,(y*W+x)*4);
 }
 return p;
}
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(const q of [rectangle,tilted,perspective]){
 for(const shadow of [false,true]){
  const rgba=photo(q,shadow),seed=q.map((p,i)=>({x:p.x+[3,-2,4,-3][i],y:p.y+[-3,3,-2,2][i]}));
  const r=refine(rgba,W,V,seed);
  assert(r,'native fit: '+JSON.stringify({q,shadow}));
  assert(r.p.every((p,i)=>d(p,q[i])<3),JSON.stringify({q,shadow,r}));
 }
}
assert.equal(refine(photo(rectangle,false,true),W,V,rectangle),null,'blank rejected');
const noisy=rectangle.map((p,i)=>({...p,x:p.x+(i===1?1:0),y:p.y+(i===3?1:0)}));
let r=stable(noisy,1);assert(r.affine);assert(r.p.every((p,i)=>d(p,noisy[i])<=1));assert(Math.abs(r.p[0].x+r.p[2].x-r.p[1].x-r.p[3].x)<1e-9);
r=stable(perspective,1);assert(!r.affine&&r.p.every((p,i)=>d(p,perspective[i])===0),'real perspective unchanged');
const source=H(stable(rectangle,1).p,5,5),A={x:150,y:120},B={x:258,y:120};assert(Math.abs(d(source(A),source(B))-3)<1e-9);
for(const [scale,enlarge,expected] of [['1',true,1],['2',true,2],['4',true,4],['5.5',true,5.5],['4',false,1]]){let q=calibrate(source,rectangle,[],scale,enlarge);assert(q.ok&&q.outputFactor===expected);assert(Math.abs(d(source(A),source(B))*q.outputFactor-3*expected)<1e-9)}
const far=[{x:300,y:40},{x:500,y:40},{x:500,y:350},{x:300,y:350}];
const r1=risk(H,rectangle,5,5,far,1,1),r4=risk(H,rectangle,5,5,far,1,4);assert(Number.isFinite(r1)&&r1>0&&Math.abs(r4-r1*4)<1e-9);
assert(html.includes('calibrationCache53?.key===key53')&&html.includes('const stable')&&html.includes('calibrationRisk53=digital53CalibrationRisk')&&html.includes('if(precise)return [precise]'),'cache, actual CAD calibration, sensitivity warning and efficient reference scan');
console.log('PASS native edge fit (rectangular, rotated, true perspective, shadow), blank rejection, affine only within uncertainty, all factors, and bounded precision estimate');
