import assert from 'node:assert/strict';
import {digitizationCoreSource} from '../cloudflare/digitization-core.mjs';
const {digital40FindReference:find,digital40Zoom:zoom}=await import('data:text/javascript;base64,'+Buffer.from(digitizationCoreSource+'\nexport {digital40FindReference,digital40Zoom};').toString('base64'));
const w=800,h=600;
function raster(polys){const a=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++)a.set([45,56,75,255],i*4);for(const [q,c] of polys){for(let y=0;y<h;y++)for(let x=0;x<w;x++){let inside=false;for(let i=0,j=q.length-1;i<q.length;j=i++){let p=q[i],v=q[j];if((p[1]>y+.5)!==(v[1]>y+.5)&&x+.5<(v[0]-p[0])*(y+.5-p[1])/(v[1]-p[1])+p[0])inside=!inside}if(inside)a.set(c,(y*w+x)*4)}}return a}
const shirt=[[310,50],[460,50],[490,110],[560,140],[510,270],[540,560],[310,560]];
const square=[[65,100],[165,100],[165,200],[65,200]],tilted=[[65,100],[167,115],[151,221],[49,205]],perspective=[[67,100],[169,111],[160,206],[51,219]];
const ink=[35,170,213,255],paper=[245,242,233,255],test=q=>find(raster([[shirt,paper],[q,ink]]),w,h);
for(const q of [square,tilted,perspective]){const c=test(q);assert.equal(c.length,1,JSON.stringify(c));assert(c[0].p.every((p,i)=>Math.hypot(p.x-q[i][0],p.y-q[i][1])<3.5),JSON.stringify(c));}
assert.equal(find(raster([[shirt,paper]]),w,h).length,0);
assert.equal(find(raster([[shirt,paper],[square,ink],[[[600,250],[685,250],[685,335],[600,335]],[210,90,35,255]]]),w,h).length,2);
assert.equal(find(raster([[shirt,paper],[square,[245,208,52,255]]]),w,h).length,1);
assert.equal(find(raster([[shirt,paper],[square,[186,187,189,255]]]),w,h).length,1);
assert.equal(find(raster([[[[0,0],[80,0],[80,80],[0,80]],ink]]),w,h).length,0);
let offset={x:100,y:-60},z=1,c={x:385,y:315},anchor={x:57,y:92};
const source=(o,k)=>({x:(anchor.x-c.x-o.x)/k,y:(anchor.y-c.y-o.y)/k});let start=source(offset,z);
for(let i=0;i<50;i++){const q=zoom(offset,z,1.18,anchor,c);offset=q.offset;z=q.zoom;let p=source(offset,z);assert(Math.abs(p.x-start.x)<1e-9&&Math.abs(p.y-start.y)<1e-9);}
for(let i=0;i<50;i++){const q=zoom(offset,z,1/1.18,anchor,c);offset=q.offset;z=q.zoom;let p=source(offset,z);assert(Math.abs(p.x-start.x)<1e-9&&Math.abs(p.y-start.y)<1e-9);}
console.log('PASS square, rotated, perspective, neutral/colored, ambiguous, no reference, border rejection and cursor anchored zoom at both bounds');

// Low-contrast beige card on unevenly illuminated grey paper. Its colour
// overlaps the background, but the four sustained material edges survive.
function shadedReference(withCard=true,onlyPencil=false){
 const a=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const light=183+16*Math.sin(x/180)+23*Math.cos(y/155);
  const inside=x>=94&&x<218&&y>=347&&y<471;
  const shadow=x>=91&&x<221&&y>=345&&y<476;
  const pencil=(Math.abs(x-94)<1.4||Math.abs(x-218)<1.4)&&y>=347&&y<=471||(Math.abs(y-347)<1.4||Math.abs(y-471)<1.4)&&x>=94&&x<=218;
  const c=withCard&&inside?[light+10,light+3,light-9]:withCard&&shadow?[light-10,light-14,light-14]:onlyPencil&&pencil?[light-48,light-48,light-48]:[light,light-1,light-2];
  a.set([...c,255],(y*w+x)*4);
 }
 return a;
}
const pale=find(shadedReference(),w,h);
assert.equal(pale.length,1,JSON.stringify(pale));
const paleExpected=[[94,347],[218,347],[218,471],[94,471]];
assert(pale[0].p.every((p,i)=>Math.hypot(p.x-paleExpected[i][0],p.y-paleExpected[i][1])<7),JSON.stringify(pale));
assert.equal(find(shadedReference(false,true),w,h).length,0,'pencil-only square is not a separate calibration card');
assert.equal(find(shadedReference(false,false),w,h).length,0,'smooth shade is not a calibration card');
console.log('PASS low-contrast beige reference with uneven lighting, and false-square rejection');
