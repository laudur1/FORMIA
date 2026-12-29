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
