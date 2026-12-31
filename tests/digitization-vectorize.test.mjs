import assert from 'node:assert/strict';
import {digitizationCoreSource} from '../cloudflare/digitization-core.mjs';
const {digital41Vectorize:vectorize}=await import('data:text/javascript;base64,'+Buffer.from(digitizationCoreSource+'\nexport {digital41Vectorize};').toString('base64'));
const w=800,h=600,ref=[{x:50,y:70},{x:150,y:70},{x:150,y:170},{x:50,y:170}];
function image(bg=[55,64,78]){
 const a=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++)a.set([...bg,255],i*4);
 function pixel(x,y,c){x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<w&&y<h)a.set([...c,255],(y*w+x)*4)}
 function polygon(p,c){for(let y=0;y<h;y++)for(let x=0;x<w;x++){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [ax,ay]=p[i],[bx,by]=p[j];if((ay>y+.5)!==(by>y+.5)&&x+.5<(bx-ax)*(y+.5-ay)/(by-ay)+ax)inside=!inside}if(inside)pixel(x,y,c)}}
 function line(p,q,c,width=2){let l=Math.hypot(q[0]-p[0],q[1]-p[1]);for(let i=0;i<=l*2;i++){let t=i/(l*2||1),x=p[0]+(q[0]-p[0])*t,y=p[1]+(q[1]-p[1])*t;for(let v=-width;v<=width;v++)for(let u=-width;u<=width;u++)if(u*u+v*v<=width*width)pixel(x+u,y+v,c)}}
 function path(p,c,width=2,closed=false){for(let i=1;i<p.length;i++)line(p[i-1],p[i],c,width);if(closed)line(p.at(-1),p[0],c,width)}
 polygon(ref.map(p=>[p.x,p.y]),[30,154,220]);return {a,pixel,polygon,line,path}
}
const contour=[[250,90],[440,90],...Array.from({length:45},(_,i)=>[440+52*Math.sin(i/44*Math.PI/2),90+150*i/44]),[520,500],[250,500]];
const curve=Array.from({length:45},(_,i)=>[275+170*i/44,355-67*Math.sin(i/44*Math.PI)]);
function marks(im){im.line([270,200],[445,200],[45,45,45],2);im.line([360,115],[360,480],[45,45,45],2);im.path(curve,[40,100,170],2);im.line([283,435],[322,475],[105,105,105],1);for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++)if(x*x+y*y<10)im.pixel(470+x,460+y,[20,20,20]);}
function check(q,kind){console.log(kind,q.reason,q.kind,'outline',q.outline?.length,'marks',q.paths?.length,'curves',q.paths?.filter(v=>v.curved).length,'dots',q.paths?.filter(v=>v.p.length===1).length);assert.equal(q.reason,'ok');assert.equal(q.kind,kind);assert(q.outline.length>6);assert(q.paths.some(p=>p.curved),'native curve candidate');assert(q.paths.some(p=>!p.closed&&p.p.length===2),'straight line');assert(q.paths.some(p=>p.p.length===1),'dot retained');assert(q.paths.every(p=>p.p.every(v=>v.x>200)),'reference square excluded');assert(q.enhanced.length===w*h*4);const xs=q.outline.map(p=>p.x),ys=q.outline.map(p=>p.y);assert(Math.abs(Math.min(...xs)-250)<5&&Math.abs(Math.max(...xs)-520)<5&&Math.abs(Math.min(...ys)-90)<5&&Math.abs(Math.max(...ys)-500)<5,'dimensions preserved');}
let im=image();im.polygon(contour,[246,245,235]);marks(im);let a=vectorize(im.a,w,h,ref);check(a,'paper');
im=image([249,248,242]);im.path(contour,[45,45,45],2,true);marks(im);let b=vectorize(im.a,w,h,ref);check(b,'drawn');
im=image([50,60,75]);im.polygon([[190,25],[760,25],[760,575],[190,575]],[248,248,241]);im.path(contour,[60,60,60],2,true);marks(im);check(vectorize(im.a,w,h,ref),'drawn');
im=image([249,248,242]);im.line([300,100],[500,400],[30,30,30],2);assert.notEqual(vectorize(im.a,w,h,ref).reason,'ok');
im=image();im.polygon([[200,100],[390,100],[390,490],[200,490]],[240,240,230]);im.polygon([[500,100],[690,100],[690,490],[500,490]],[240,240,230]);assert.equal(vectorize(im.a,w,h,ref).reason,'ambiguous');
console.log('PASS automatic cut-out and drawn-outline reconstruction, curves, straight lines, dots, ambiguity and no fabricated outline');

// Faint pencil on unevenly lit paper, handwritten labels inside and outside.
// Local graphite contrast is just 8–14 intensity levels, well below the old
// global contour threshold; illumination varies gradually by much more.
function faintPhoto(withPattern=true,partial=false){
 const a=new Uint8ClampedArray(w*h*4),shade=(x,y)=>Math.round(195+24*Math.sin(x/145)+12*Math.cos(y/160)+22*Math.exp(-((x-130)**2+(y-480)**2)/7500));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=shade(x,y),i=(y*w+x)*4;a.set([v,v-2,v-5,255],i)}
 const dark=(x,y,amount)=>{if(x>=0&&x<w&&y>=0&&y<h){const i=(y*w+x)*4;const v=shade(x,y)-amount;a[i]=Math.min(a[i],v);a[i+1]=Math.min(a[i+1],v-2);a[i+2]=Math.min(a[i+2],v-5)}};
 const stroke=(q,r,amount=12)=>{const L=Math.hypot(r[0]-q[0],r[1]-q[1]);for(let j=0;j<=L*2;j++){const t=j/(L*2||1),x=Math.round(q[0]+(r[0]-q[0])*t),y=Math.round(q[1]+(r[1]-q[1])*t);dark(x,y,amount);dark(x-1,y,Math.round(amount*.65));dark(x,y-1,Math.round(amount*.65))}};
 const chain=(p,amount=12)=>{for(let i=1;i<p.length;i++)stroke(p[i-1],p[i],amount)};
 if(withPattern){const p=[[275,72],[380,65],[420,90],[450,135],[472,185],[497,204],[483,330],[490,502],[330,505],[290,380],[270,235],[275,72]];
  if(partial)chain(p.slice(0,-1),12);else chain(p,12);
  chain([[278,218],[493,218]],12);chain([[308,389],[486,389]],11);chain([[382,70],[382,501]],13);
  chain(Array.from({length:35},(_,i)=>[300+140*i/34,95+110*Math.sin(i/34*Math.PI/2)]),14);
  // Exterior leader and numbers should not alter the outline.
  chain([[489,389],[535,389],[529,383]],23);chain([[540,374],[550,370],[555,378],[539,390],[556,390]],28);
  // Interior A and M: small disconnected nearby glyphs.
  chain([[414,421],[419,409],[425,421],[416,416],[423,416]],45);
  chain([[432,421],[432,409],[438,416],[443,409],[443,421]],45);
 }
 for(let y=70;y<170;y++)for(let x=50;x<150;x++){a.set([33,134,190,255],(y*w+x)*4)}
 return a;
}
const faint=vectorize(faintPhoto(),w,h,ref,55,'auto');
console.log('faint',faint.reason,faint.kind,faint.outline?.length,faint.excludedLabels,faint.paths?.length);
assert.equal(faint.reason,'ok');assert.equal(faint.kind,'drawn');
const fx=faint.outline.map(p=>p.x),fy=faint.outline.map(p=>p.y);
assert(Math.min(...fx)>260&&Math.min(...fx)<282&&Math.max(...fx)>485&&Math.max(...fx)<505&&Math.min(...fy)<76&&Math.max(...fy)>491&&Math.max(...fy)<514,'full pencil mold, not a shadow or exterior note');
assert(faint.paths.some(p=>p.p.length===2&&Math.hypot(p.p[1].x-p.p[0].x,p.p[1].y-p.p[0].y)>80),'long construction retained');
assert(faint.paths.every(v=>!v.p.some(p=>p.x>410&&p.x<450&&p.y>406&&p.y<425)),'letter clusters excluded');
assert(faint.excludedLabels>=2,'likely adjacent glyphs filtered');
assert.notEqual(vectorize(faintPhoto(false),w,h,ref).reason,'ok','illumination alone rejected');
console.log('PASS faint graphite, lighting differences, outside leaders and inside handwritten labels');
assert.notEqual(vectorize(faintPhoto(true,true),w,h,ref).reason,'ok','partial enclosed construction cell must not be accepted as full mold');
console.log('PASS incomplete outer contour rejected instead of exporting a construction cell');
assert(faint.annotationRegions.some(r=>r.x<430&&r.X>430&&r.y<421&&r.Y>421),'interior handwriting crop preserved');
assert(faint.annotationRegions.some(r=>r.X>545&&r.y<383&&r.Y>383),'exterior measurement crop preserved even near leader');
assert.equal(a.annotationRegions.length,0,'clear guide lines and isolated dot are not interpreted as handwriting');
console.log('PASS annotation crops kept separately from CAD geometry');

// A thin, nearly continuous straight guide with a sub-pixel/short scan break.
im=image([246,245,240]);im.path([[235,90],[520,90],[520,505],[235,505]],[55,55,55],2,true);
im.line([260,270],[371,270],[55,55,55],1);im.line([375,270],[490,270],[55,55,55],1);
im.path(Array.from({length:52},(_,i)=>[270+210*i/51,370-43*Math.sin(i/51*Math.PI)]),[55,55,55],1);
const clean=vectorize(im.a,w,h,ref);
assert.equal(clean.reason,'ok');assert(clean.paths.some(v=>!v.closed&&Math.min(...v.p.map(q=>q.x))<268&&Math.max(...v.p.map(q=>q.x))>482&&v.p.every(q=>Math.abs(q.y-270)<4)),'collinear scan fragments joined into a clean continuous guide');
assert(clean.paths.some(v=>v.curved),'curve remains distinct from straight guide');
console.log('PASS short compatible cracks joined without flattening curves');

// A shallow internal branch touches a transverse guide and meets a
// longitudinal guide at a separate real point. Preserve both geometry
// families and the genuine stepped edge, despite a tiny scan break.
im=image([245,244,239]);
im.path([[240,105],[460,85],[590,230],[570,500],[270,505],[270,453],[248,453],[240,105]],[42,42,42],2,true);
im.line([240,260],[585,260],[50,50,50],1);
im.line([395,120],[395,480],[50,50,50],1);
im.line([520,249],[510,500],[50,50,50],1);
im.line([330,117],[395,260],[50,50,50],1);
const shallow=Array.from({length:71},(_,i)=>{const t=i/70,u=1-t;return [u*u*u*330+3*u*u*t*367+3*u*t*t*458+t*t*t*520,u*u*u*117+3*u*u*t*270+3*u*t*t*283+t*t*t*249]});
im.path(shallow,[55,55,55],1);
const topology=vectorize(im.a,w,h,ref);
assert.equal(topology.reason,'ok');
assert(topology.paths.some(v=>v.curved&&Math.min(...v.p.map(q=>q.y))<150&&Math.max(...v.p.map(q=>q.x))>475),'continuous internal curve recovered');
const borderDistance=q=>Math.min(...topology.outline.map((a,i)=>{const b=topology.outline[(i+1)%topology.outline.length],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(q.x-a.x-t*dx,q.y-a.y-t*dy)}));
assert(topology.paths.some(v=>v.p.length>=2&&Math.abs(v.p[0].y-260)<8&&Math.abs(v.p.at(-1).y-260)<8&&Math.abs(v.p[0].x-v.p.at(-1).x)>320&&borderDistance(v.p[0])<.01&&borderDistance(v.p.at(-1))<.01),'transverse guide reaches both boundaries');
assert(topology.outline.some(q=>Math.abs(q.x-270)<7&&Math.abs(q.y-453)<7),'genuine edge step preserved');
const hd=topology.paths.find(v=>v.curved&&Math.min(...v.p.map(q=>q.y))<150&&Math.max(...v.p.map(q=>q.x))>475);
const joint=hd.p[0].y>hd.p.at(-1).y?hd.p[0]:hd.p.at(-1);
const guide=topology.paths.find(v=>Math.abs(v.p[0].y-260)<8&&Math.abs(v.p.at(-1).y-260)<8&&Math.abs(v.p[0].x-v.p.at(-1).x)>320);
const lateral=topology.paths.find(v=>v!==hd&&Math.min(...v.p.map(q=>q.x))>495&&Math.max(...v.p.map(q=>q.y))>450);
const distanceTo=(q,p)=>Math.min(...p.slice(1).map((b,i)=>{const a=p[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(q.x-a.x-t*dx,q.y-a.y-t*dy)}));
assert(lateral&&distanceTo(joint,lateral.p)<1e-6&&distanceTo(joint,guide.p)<1e-6,'curve, lateral and transverse guide meet at one exact point');
console.log('PASS intersecting curve, transverse guide and actual contour step');

// Grainline classification is orientation independent and requires
// arrow evidence plus a shaft. Ordinary attached construction survives.
const markSource=digitizationCoreSource.slice(digitizationCoreSource.indexOf('function stripGrainlines('),digitizationCoreSource.indexOf('const rawVectors=vectors;'));
const {stripGrainlines}=await import('data:text/javascript;base64,'+Buffer.from('const refPixels=100,outline=[{x:0,y:0},{x:600,y:0},{x:600,y:600},{x:0,y:600}];'+markSource+'\nexport {stripGrainlines};').toString('base64'));
const stroke=(...pairs)=>({p:pairs.map(([x,y])=>({x,y})),closed:false,curved:false});
for(const angle of [0,Math.PI/2,Math.PI/4]){
 const u=[Math.cos(angle),Math.sin(angle)],n=[-u[1],u[0]],p=(t,s=0)=>[300+t*u[0]+s*n[0],300+t*u[1]+s*n[1]];
 const base=stroke(p(-160),p(0)),rest=stroke(p(0),p(160)),a=stroke(p(-160),p(-144,8)),b=stroke(p(160),p(145,-8));
 const guide=stroke(p(0,-95),p(0,100)),plain=stroke(p(-100,50),p(100,50));
 assert.deepEqual(stripGrainlines([base,rest,a,b,guide,plain],[base,rest,a,b,guide,plain]),[guide,plain],'shaft, fragmented shaft and wings removed at each orientation');
 assert.deepEqual(stripGrainlines([base,rest,guide,plain],[base,rest,guide,plain]),[base,rest,guide,plain],'no arrows, no removal');
 const attached=stroke(p(-160,-90),p(-160,90));
 assert(stripGrainlines([base,rest,a,b,attached],[base,rest,a,b,attached]).includes(base),'construction junction at shaft end is protected');
 const one=stroke(p(160),p(143,9));
 assert.deepEqual(stripGrainlines([base,rest,one,guide],[base,rest,one,guide]),[guide],'single isolated arrow and shaft removed');
}
console.log('PASS grainline shafts and arrowheads are excluded in horizontal, vertical and diagonal orientations; construction lines protected');
