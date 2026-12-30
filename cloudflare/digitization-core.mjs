// Browser source stored as data: Wrangler/esbuild must not rewrite functions that are embedded in HTML.
export const digitizationCoreSource = String.raw`// Pure, bounded geometry for the raster digitization wizard. No editor state or network.
function digital38Calibration(H0, refs, controls, scale, enlarge) {
 const result={ok:false,factor:null,outputFactor:1,checks:[],reason:'missing',nonparallel:false,independent:0};
 if(typeof H0!=='function'||refs.length!==4)return result;
 const numeric=Number(scale),unknown=scale==='unknown';
 if(!unknown&&(!Number.isFinite(numeric)||numeric<1/100||numeric>1000))return {...result,reason:'scale'};
 if(!controls.length)return {...result,ok:!unknown||!enlarge,reason:unknown&&enlarge?'missing':'reference',factor:unknown?null:numeric,outputFactor:enlarge&&!unknown?numeric:1};
 const inside=p=>{let sign=0;for(let i=0;i<refs.length;i++){const a=refs[i],b=refs[(i+1)%refs.length],v=(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);if(Math.abs(v)<1e-8)continue;const s=Math.sign(v);if(sign&&s!==sign)return false;sign=s;}return true;};
 const checked=controls.map(c=>{
  const [a,b]=c.p||[],known=Number(c.known);if(!a||!b||!Number.isFinite(known)||known<=0||known>10000)return {known,valid:false,reason:'value'};
  if(inside(a)||inside(b))return {known,valid:false,reason:'square'};
  try{const p=H0(a),q=H0(b),dx=q.x-p.x,dy=q.y-p.y,physical=Math.hypot(dx,dy);if(physical<.05||Math.hypot(b.x-a.x,b.y-a.y)<8||!Number.isFinite(physical))return {known,valid:false,reason:'short'};return {known,physical,dx,dy,valid:true,p:[p,q]}}catch{return {known,valid:false,reason:'perspective'}}
 });
 // Unknown source: use just the first valid reference as anchor; independent later
 // references must agree. Never fit all measurements to hide deformation.
 const factor=unknown?(checked[0]?.valid?checked[0].known/checked[0].physical:null):numeric;
 if(!Number.isFinite(factor)||factor<1/100||factor>1000)return {...result,reason:'scale',checks:checked};
 const checks=checked.map((c,i)=>{if(!c.valid)return c;const measured=c.physical*factor,error=measured-c.known,pct=Math.abs(error)/c.known*100;return {...c,anchor:unknown&&i===0,measured,error,pct,ok:Math.abs(error)<=.2+1e-8&&pct<=1+1e-8}});
 // For 1:2 or 1:4, compare in final full-size units, even when preserving source size.
 // Optional controls check the directions actually measured. Reject repeated/reversed segments.
 let nonparallel=false,duplicate=false;
 for(let i=0;i<checks.length;i++)for(let j=0;j<i;j++){const a=checks[i],b=checks[j];if(!a.valid||!b.valid)continue;const sine=Math.abs(a.dx*b.dy-a.dy*b.dx)/(a.physical*b.physical);if(sine>=.35)nonparallel=true;const gap=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);if((gap(a.p[0],b.p[0])<=.03&&gap(a.p[1],b.p[1])<=.03)||(gap(a.p[0],b.p[1])<=.03&&gap(a.p[1],b.p[0])<=.03))duplicate=true}
 const independent=checks.filter(c=>c.valid&&!c.anchor).length;
 const ok=checks.every(c=>c.valid&&c.ok)&&!duplicate;
 const errRows=checks.filter(c=>c.valid);
 const worst=errRows.reduce((a,b)=>Math.abs(b.error||0)>Math.abs(a.error||0)?b:a,errRows[0]||{known:0,measured:0,error:0,pct:0});
 return {ok,factor,outputFactor:enlarge?factor:1,checks,nonparallel,independent,reason:duplicate?'duplicate':!checks.every(c=>c.valid)?'invalid':!checks.every(c=>c.ok)?'mismatch':'ok',known:worst.known,measured:worst.measured,error:worst.error,pct:worst.pct,separate:checks.every(c=>c.reason!=='square')};
}

// Convert bounded raster ink to editable centerline candidates. Result is deliberately
// geometry only, never assumes a text glyph, dart or other semantic marking.
function digital38TraceInk(rgba,w,h,outline,sensitivity=55){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<8||h<8||w*h>2100000||rgba.length!==w*h*4||outline.length<3||outline.length>1800)throw Error('invalid_raster');
 const N=w*h,inside=new Uint8Array(N);
 // Scanline polygon mask (no per-pixel point-in-polygon). Remove a thin border to
 // avoid tracing the already recovered external outline a second time.
 for(let y=0;y<h;y++){const yy=y+.5,xs=[];for(let i=0,j=outline.length-1;i<outline.length;j=i++){const a=outline[j],b=outline[i];if((a.y>yy)!==(b.y>yy))xs.push(a.x+(yy-a.y)*(b.x-a.x)/(b.y-a.y))}xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2){const lo=Math.max(0,Math.ceil(xs[i]-.5)),hi=Math.min(w,Math.ceil(xs[i+1]-.5));if(hi>lo)inside.fill(1,y*w+lo,y*w+hi)}}
 let interior=inside;for(let pass=0;pass<3;pass++){const m=new Uint8Array(N);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(interior[i]&&interior[i-1]&&interior[i+1]&&interior[i-w]&&interior[i+w])m[i]=1}interior=m}
 // Box mean per RGB channel, masked to paper, for local contrast rather than
 // a fixed black threshold. Detects pencil and colored ink on contrasting paper.
 const stride=w+1,sz=(w+1)*(h+1),sumR=new Uint32Array(sz),sumG=new Uint32Array(sz),sumB=new Uint32Array(sz),sumN=new Uint32Array(sz);
 for(let y=1;y<=h;y++){let rr=0,gg=0,bb=0,nn=0;for(let x=1;x<=w;x++){const i=(y-1)*w+x-1,j=i*4,k=y*stride+x;if(inside[i]){rr+=rgba[j];gg+=rgba[j+1];bb+=rgba[j+2];nn++}sumR[k]=sumR[k-stride]+rr;sumG[k]=sumG[k-stride]+gg;sumB[k]=sumB[k-stride]+bb;sumN[k]=sumN[k-stride]+nn}}
 const box=(a,x0,y0,x1,y1)=>a[y1*stride+x1]-a[y0*stride+x1]-a[y1*stride+x0]+a[y0*stride+x0];
 const hist=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)];let samples=0;
 for(let y=1;y<h-1;y+=3)for(let x=1;x<w-1;x+=3){const i=y*w+x;if(interior[i]){for(let c=0;c<3;c++)hist[c][rgba[i*4+c]]++;samples++}}
 const paper=hist.map(a=>{let n=0;for(let v=0;v<256;v++){n+=a[v];if(n>=samples/2)return v}return 255});
 const ink=new Uint8Array(N),radius=Math.max(5,Math.min(15,Math.round(Math.max(w,h)/100))),threshold=48-Number(sensitivity)*.36;
 let pixels=0,area=0;
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(!interior[i])continue;area++;const x0=Math.max(0,x-radius),y0=Math.max(0,y-radius),x1=Math.min(w,x+radius+1),y1=Math.min(h,y+radius+1),n=box(sumN,x0,y0,x1,y1);if(n<12)continue;const j=i*4,dr=rgba[j]-box(sumR,x0,y0,x1,y1)/n,dg=rgba[j+1]-box(sumG,x0,y0,x1,y1)/n,db=rgba[j+2]-box(sumB,x0,y0,x1,y1)/n;
  // Absolute brightness and channel contrast: different colors, even similar luminance.
  const contrast=Math.max(Math.abs(dr),Math.abs(dg),Math.abs(db));if(contrast>=threshold&&Math.max(Math.abs(rgba[j]-paper[0]),Math.abs(rgba[j+1]-paper[1]),Math.abs(rgba[j+2]-paper[2]))>=threshold*.7){ink[i]=1;pixels++}
 }
 if(!pixels)return {paths:[],limited:false};
 // Avoid treating textured paper or an image of a filled garment as line art.
 if(pixels>area*.32)return {paths:[],limited:true};
 // Zhang-Suen thinning: graph centerlines, bounded passes and work.
 const remove=new Int32Array(N);let changed=true,iterations=0;
 for(;changed&&iterations<32;iterations++){changed=false;for(let phase=0;phase<2;phase++){let count=0;for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(!ink[i])continue;const a=ink[i-w],b=ink[i-w+1],c=ink[i+1],d=ink[i+w+1],e=ink[i+w],f=ink[i+w-1],g=ink[i-1],j=ink[i-w-1],n=a+b+c+d+e+f+g+j;if(n<2||n>6)continue;const t=(!a&&b)+(!b&&c)+(!c&&d)+(!d&&e)+(!e&&f)+(!f&&g)+(!g&&j)+(!j&&a);if(t!==1)continue;if(phase===0?a*c*e===0&&c*e*g===0:a*c*g===0&&a*e*g===0)remove[count++]=i}if(count){changed=true;for(let k=0;k<count;k++)ink[remove[k]]=0}}}
 // 8-neighbor graph, omitting diagonal shortcuts that would falsely split a
 // smooth staircase into junctions. Break at true junctions, preserve loops.
 const deg=new Uint8Array(N),seen=new Uint8Array(N),dirs=[[-1,0],[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1]];
 function neighbor(i,k){const y=(i/w)|0,x=i-y*w,[dy,dx]=dirs[k],nx=x+dx,ny=y+dy;if(nx<=0||nx>=w-1||ny<=0||ny>=h-1)return -1;const j=ny*w+nx;if(!ink[j])return -1;if(dx&&dy&&(ink[y*w+nx]||ink[ny*w+x]))return -1;return j}
 for(let i=0;i<N;i++)if(ink[i])for(let k=0;k<8;k++)if(neighbor(i,k)>=0)deg[i]++;
 function trace(start,k){let path=[start],cur=start,closed=false;for(let n=0;n<N;n++){const j=neighbor(cur,k);if(j<0||(seen[cur]&(1<<k)))break;seen[cur]|=1<<k;seen[j]|=1<<((k+4)%8);path.push(j);if(j===start){closed=true;break}if(deg[j]!==2)break;let next=-1;for(let v=0;v<8;v++)if(neighbor(j,v)>=0&&!(seen[j]&(1<<v))){next=v;break}if(next<0)break;cur=j;k=next}return {path,closed}}
 function simplify(points,tol){const keep=new Uint8Array(points.length);keep[0]=keep[points.length-1]=1;let todo=[[0,points.length-1]];while(todo.length){const [a,b]=todo.pop(),p=points[a],q=points[b],dx=q.x-p.x,dy=q.y-p.y,l=dx*dx+dy*dy;let max=tol*tol,ix=-1;for(let j=a+1;j<b;j++){let v=points[j],u=l?Math.max(0,Math.min(1,((v.x-p.x)*dx+(v.y-p.y)*dy)/l)):0,d=(v.x-p.x-u*dx)**2+(v.y-p.y-u*dy)**2;if(d>max){max=d;ix=j}}if(ix>=0){keep[ix]=1;todo.push([a,ix],[ix,b])}}return points.filter((_,i)=>keep[i])}
 const paths=[];let limited=changed,stopped=false,pointsTotal=0;
 function add(path,closed){if(path.length<6)return;const points=path.map(i=>({x:i%w+.5,y:((i/w)|0)+.5}));let simple;if(closed){const split=Math.floor((points.length-1)/2);simple=[...simplify(points.slice(0,split+1),.65).slice(0,-1),...simplify(points.slice(split),.65).slice(0,-1)];if(simple.length<3)return}else simple=simplify(points,.65);if(simple.length<2)return;if(paths.length>=240||pointsTotal+simple.length>8000){limited=true;stopped=true;return}pointsTotal+=simple.length;paths.push({p:simple,closed})}
 for(let pass=0;pass<2&&!stopped;pass++)for(let i=0;i<N&&!stopped;i++)if(ink[i]&&(pass===1?deg[i]===2:deg[i]!==2))for(let k=0;k<8;k++){if(neighbor(i,k)<0||(seen[i]&(1<<k)))continue;const q=trace(i,k);add(q.path,q.closed);if(stopped)break}
 return {paths,limited};
}

// Bounded, color-connected reference paper detection; independent of zoom and scale.
// Candidates are full quadrilaterals, not axis-aligned bounding boxes. Ambiguous
// candidates are returned for user selection instead of guessing.
function digital40FindReference(rgba,w,h,roi=false){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<16||h<16||w*h>1300000||rgba.length!==w*h*4)return [];
 const n=w*h,seen=new Uint8Array(n),queue=new Int32Array(n),min=Math.max(100,n*(roi ? .015 : .00045)),max=n*(roi ? .86 : .36),out=[];
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const area=p=>Math.abs(p.reduce((sum,a,i)=>sum+a.x*p[(i+1)%p.length].y-a.y*p[(i+1)%p.length].x,0))/2;
 const length=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
 function hull(points){
  points.sort((a,b)=>a.x-b.x||a.y-b.y);const lo=[],hi=[];
  for(const p of points){while(lo.length>1&&cross(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p)}
  for(let i=points.length-1;i>=0;i--){const p=points[i];while(hi.length>1&&cross(hi[hi.length-2],hi[hi.length-1],p)<=0)hi.pop();hi.push(p)}
  return lo.slice(0,-1).concat(hi.slice(0,-1));
 }
 // Use seed and local similarity to resist gradual shading and isolate sharp paper edges.
 function add(j,i,r,g,b,tail){if(seen[j])return tail;let q=j*4,k=i*4;if(Math.max(Math.abs(rgba[q]-r),Math.abs(rgba[q+1]-g),Math.abs(rgba[q+2]-b))>35||Math.max(Math.abs(rgba[q]-rgba[k]),Math.abs(rgba[q+1]-rgba[k+1]),Math.abs(rgba[q+2]-rgba[k+2]))>27)return tail;seen[j]=1;queue[tail++]=j;return tail}
 for(let seed=0;seed<n;seed++){
  if(seen[seed])continue;let r=rgba[seed*4],g=rgba[seed*4+1],b=rgba[seed*4+2],tail=1,head=0,x0=w,x1=-1,y0=h,y1=-1;seen[seed]=1;queue[0]=seed;
  while(head<tail){let i=queue[head++],y=(i/w)|0,x=i-y*w;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);if(x>0)tail=add(i-1,i,r,g,b,tail);if(x<w-1)tail=add(i+1,i,r,g,b,tail);if(y>0)tail=add(i-w,i,r,g,b,tail);if(y<h-1)tail=add(i+w,i,r,g,b,tail)}
  let W=x1-x0+1,H=y1-y0+1;
  if(tail<min||tail>max||W<12||H<12||W>2*H||H>2*W||x0<1||y0<1||x1>=w-1||y1>=h-1||tail/(W*H)<.39)continue;
  const left=new Int32Array(H).fill(w),right=new Int32Array(H).fill(-1),top=new Int32Array(W).fill(h),bottom=new Int32Array(W).fill(-1);
  for(let k=0;k<tail;k++){let i=queue[k],y=((i/w)|0),x=i-y*w,j=y-y0;left[j]=Math.min(left[j],x);right[j]=Math.max(right[j],x);const kx=x-x0;top[kx]=Math.min(top[kx],y);bottom[kx]=Math.max(bottom[kx],y)}
  const points=[];for(let j=0;j<H;j++)if(right[j]>=0){points.push({x:left[j],y:y0+j});if(right[j]!==left[j])points.push({x:right[j],y:y0+j})}
  for(let j=0;j<W;j++)if(bottom[j]>=0){points.push({x:x0+j,y:top[j]});if(bottom[j]!==top[j])points.push({x:x0+j,y:bottom[j]})}
  const q=hull(points),a=area(q);if(q.length<4||!a||tail/a<.84||tail/a>1.22)continue;
  while(q.length>4){let best=Infinity,k=0;for(let j=0;j<q.length;j++){let v=Math.abs(cross(q[(j+q.length-1)%q.length],q[j],q[(j+1)%q.length]));if(v<best){best=v;k=j}}q.splice(k,1)}
  const qa=area(q);if(qa/a<.92||tail/qa>1.24)continue;
  const sides=q.map((p,i)=>length(p,q[(i+1)%4])),ratio=(sides[0]+sides[2])/(sides[1]+sides[3]);
  if(Math.min(...sides)<11||ratio<.65||ratio>1.54||Math.max(...sides)/Math.min(...sides)>2.15)continue;
  let angle=0;for(let i=0;i<4;i++){const p=q[i],u=q[(i+3)%4],v=q[(i+1)%4];angle=Math.max(angle,Math.abs((u.x-p.x)*(v.x-p.x)+(u.y-p.y)*(v.y-p.y))/(length(p,u)*length(p,v)))}
  if(angle>.58)continue;
  // Start at the upper-left image corner and preserve clockwise order.
  let first=0;for(let i=1;i<4;i++)if(q[i].x+q[i].y<q[first].x+q[first].y)first=i;
  // Fit the actual four edges to their boundary pixels and intersect the lines;
  // this avoids losing the pointed corners of a rotated raster square.
  const lines=q.map((p,i)=>{const v=q[(i+1)%4],dx=v.x-p.x,dy=v.y-p.y,L=Math.hypot(dx,dy),band=Math.max(1.8,Math.min(6,L*.055));let a=0,b=0,aa=0,bb=0,ab=0,n=0;
   for(const u of points){const t=((u.x-p.x)*dx+(u.y-p.y)*dy)/(L*L),d=Math.abs((u.x-p.x)*dy-(u.y-p.y)*dx)/L;if(t<.1||t>.9||d>band)continue;n++;a+=u.x;b+=u.y;aa+=u.x*u.x;bb+=u.y*u.y;ab+=u.x*u.y}
   if(n<8)return null;const x=a/n,y=b/n,theta=.5*Math.atan2(2*(ab/n-x*y),aa/n-x*x-(bb/n-y*y));let vx=Math.cos(theta),vy=Math.sin(theta);if(vx*dx+vy*dy<0){vx=-vx;vy=-vy}if(Math.abs(vx*dy-vy*dx)/L>.14)return null;return {x:x+vy*.5,y:y-vx*.5,vx,vy}
  });
  const refined=q.map((p,i)=>{const u=lines[(i+3)%4],v=lines[i];if(!u||!v)return p;const det=u.vx*v.vy-u.vy*v.vx;if(Math.abs(det)<.3)return p;const t=((v.x-u.x)*v.vy-(v.y-u.y)*v.vx)/det,pt={x:u.x+t*u.vx,y:u.y+t*u.vy};return length(p,pt)<=Math.max(5,Math.min(...sides)*.07)?pt:p});
  const corners=refined.slice(first).concat(refined.slice(0,first)).map(p=>({x:p.x+.5,y:p.y+.5}));
  const color=Math.max(r,g,b)-Math.min(r,g,b),score=(qa/a)*.4+Math.min(1,tail/qa)*.25+(1-angle)*.25+Math.min(1,color/120)*.1;
  out.push({p:corners,score,area:qa});if(out.length>24){out.sort((a,b)=>b.score-a.score);out.length=12}
 }
 return out.sort((a,b)=>b.score-a.score).slice(0,8);
}
// Transform offset from old zoom to new zoom around a screen-coordinate anchor.
// Works for both directions of the underlying world axes (photo and Cartesian view).
function digital40Zoom(offset,zoom,mult,anchor,center,min=.6,max=24){
 const next=Math.max(min,Math.min(max,zoom*mult)),ratio=next/zoom;
 return {zoom:next,offset:{x:anchor.x-center.x-(anchor.x-center.x-offset.x)*ratio,y:anchor.y-center.y-(anchor.y-center.y-offset.y)*ratio}};
}

// Photo vectorization, entirely local. Work is bounded by pixel and path limits.
// Outputs image-space geometry; calibration is applied later to every point.
function digital41Vectorize(rgba,w,h,reference,sensitivity=55,preferred='auto'){
 const n=w*h;if(!Number.isInteger(w)||!Number.isInteger(h)||w<32||h<32||n>3300000||rgba.length!==n*4||reference.length!==4)return {reason:'invalid'};
 const inside=(p,x,y)=>{let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)yes=!yes}return yes};
 const blocked=new Uint8Array(n);let rx0=Math.max(0,Math.floor(Math.min(...reference.map(p=>p.x)))-4),rx1=Math.min(w-1,Math.ceil(Math.max(...reference.map(p=>p.x)))+4),ry0=Math.max(0,Math.floor(Math.min(...reference.map(p=>p.y)))-4),ry1=Math.min(h-1,Math.ceil(Math.max(...reference.map(p=>p.y)))+4);
 // Mask the solid reference card with a small safety margin; never trace it.
 for(let y=ry0;y<=ry1;y++)for(let x=rx0;x<=rx1;x++)if(inside(reference,x+.5,y+.5)||reference.some((a,i)=>{const b=reference[(i+1)%4],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));return (x-a.x-dx*t)**2+(y-a.y-dy*t)**2<16}))blocked[y*w+x]=1;
 const radius=Math.max(7,Math.min(19,Math.round(Math.max(w,h)/90))),threshold=29-Number(sensitivity)*.23;
 function morph(a,r,dil){const tmp=new Uint8Array(n),out=new Uint8Array(n),k=2*r+1;for(let y=0;y<h;y++){let sum=0;for(let x=-r;x<w+r;x++){const add=x+r,del=x-r-1;if(add>=0&&add<w)sum+=a[y*w+add];if(del>=0&&del<w)sum-=a[y*w+del];if(x>=0&&x<w)tmp[y*w+x]=dil?+(sum>0):+(sum===k)}}for(let x=0;x<w;x++){let sum=0;for(let y=-r;y<h+r;y++){const add=y+r,del=y-r-1;if(add>=0&&add<h)sum+=tmp[add*w+x];if(del>=0&&del<h)sum-=tmp[del*w+x];if(y>=0&&y<h)out[y*w+x]=dil?+(sum>0):+(sum===k)}}return out}
 const close=(a,r)=>morph(morph(a,r,true),r,false),open=(a,r)=>morph(morph(a,r,false),r,true);

 // Directional, two-sided pencil response. A cast shadow/lighting ramp is
 // a one-sided change; a real dark stroke is darker than both flanks.
 const queue=new Int32Array(n),luma=new Uint8Array(n),ridge=new Uint8Array(n),pencil=new Uint8Array(n);
 for(let i=0;i<n;i++){let j=i*4;luma[i]=Math.round((77*rgba[j]+150*rgba[j+1]+29*rgba[j+2])/256)}
 const faint=Math.max(2.5,6.2-Number(sensitivity)*.058),strong=Math.max(5.5,11-Number(sensitivity)*.065);
 const offsets=[2,4,6],margin=7;
 for(let y=margin;y<h-margin;y++)for(let x=margin;x<w-margin;x++){const i=y*w+x;if(blocked[i])continue;
  // A little smoothing across three adjacent samples rejects JPEG speckles.
  // Two-sided contrast on horizontal, vertical and both diagonal normals.
  let response=0;
  for(let d=0;d<4;d++){let normal=d===0?1:d===1?w:d===2?w+1:w-1,tangent=d===0?w:d===1?1:d===2?w-1:w+1;
   let center=(2*luma[i]+luma[i-tangent]+luma[i+tangent])/4;
   for(const k of offsets){const a=i-k*normal,b=i+k*normal;if(blocked[a]||blocked[b])continue;const lo=(2*luma[a]+luma[a-tangent]+luma[a+tangent])/4,hi=(2*luma[b]+luma[b-tangent]+luma[b+tangent])/4;response=Math.max(response,Math.min(lo-center,hi-center))}
  }
  if(response>=faint){ridge[i]=Math.min(255,Math.round(response*8));pencil[i]=1}
 }
 // Hysteresis on connected narrow strokes. Weak graphite is accepted where
 // a coherent stroke contains stronger evidence, not in isolated background noise.
 const visited=new Uint8Array(n);
 for(let seed=0;seed<n;seed++){if(!pencil[seed]||visited[seed])continue;let head=0,tail=1,peak=0,x0=w,y0=h,X=-1,Y=-1;queue[0]=seed;visited[seed]=1;
  while(head<tail){let i=queue[head++],x=i%w,y=(i/w)|0;peak=Math.max(peak,ridge[i]/8);x0=Math.min(x0,x);X=Math.max(X,x);y0=Math.min(y0,y);Y=Math.max(Y,y);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const k=i+dy*w+dx;if(pencil[k]&&!visited[k]){visited[k]=1;queue[tail++]=k}}}
  if(tail<5||peak<strong&&Math.max(X-x0,Y-y0)<Math.max(16,Math.min(w,h)*.045))for(let k=0;k<tail;k++)pencil[queue[k]]=0;
 }
 // The card and any broad one-sided luminance change are excluded.
 const pencilGap=Math.max(2,Math.min(4,Math.round(Math.min(w,h)/200)));

 function exterior(barrier){const seen=new Uint8Array(n);let head=0,tail=0;function put(i){if(!seen[i]&&!barrier[i]){seen[i]=1;queue[tail++]=i}}for(let x=0;x<w;x++){put(x);put((h-1)*w+x)}for(let y=1;y<h-1;y++){put(y*w);put(y*w+w-1)}while(head<tail){let i=queue[head++],x=i%w;if(x)put(i-1);if(x<w-1)put(i+1);if(i>=w)put(i-w);if(i<n-w)put(i+w)}return seen}
 function filled(barrier){const ext=exterior(barrier),out=new Uint8Array(n);for(let i=0;i<n;i++)if(!ext[i]&&!blocked[i])out[i]=1;return out}
 // Retain enclosed spaces rather than EVERY dark pixel attached to an
 // outline. Handwritten dimensions, labels, leaders and arrows extending
 // outside a contour are not part of a closed pattern's boundary.
 function drawnFill(b){
  const ext=exterior(b),rooms=new Uint8Array(n),seen=new Uint8Array(n),minRoom=Math.max(24,Math.round(n*.000065));
  for(let seed=0;seed<n;seed++){if(ext[seed]||b[seed]||blocked[seed]||seen[seed])continue;let head=0,tail=1;queue[0]=seed;seen[seed]=1;
   function add(j){if(!ext[j]&&!b[j]&&!blocked[j]&&!seen[j]){seen[j]=1;queue[tail++]=j}}
   while(head<tail){let i=queue[head++],x=i%w;if(x)add(i-1);if(x<w-1)add(i+1);if(i>=w)add(i-w);if(i<n-w)add(i+w)}
   if(tail>=minRoom)for(let k=0;k<tail;k++)rooms[queue[k]]=1;
  }
  const near=morph(rooms,Math.max(2,pencilGap),true);
  for(let i=0;i<n;i++)if(b[i]&&near[i]&&!blocked[i])rooms[i]=1;
  return close(rooms,1);
 }
 function components(mask,inkBarrier=null){const ids=new Int32Array(n),found=[];let id=0;for(let seed=0;seed<n;seed++){if(!mask[seed]||ids[seed])continue;id++;let head=0,tail=1,area=0,interior=0,x0=w,y0=h,X=-1,Y=-1;queue[0]=seed;ids[seed]=id;
  function add(j){if(mask[j]&&!ids[j]){ids[j]=id;queue[tail++]=j}}
  while(head<tail){let i=queue[head++],x=i%w,y=(i/w)|0;area++;if(!inkBarrier||!inkBarrier[i])interior++;x0=Math.min(x0,x);X=Math.max(X,x);y0=Math.min(y0,y);Y=Math.max(Y,y);if(x)add(i-1);if(x<w-1)add(i+1);if(y)add(i-w);if(y<h-1)add(i+w)}
  if(area>=Math.max(400,n*.007)&&area<n*.91&&X-x0>=25&&Y-y0>=25&&x0>1&&y0>1&&X<w-2&&Y<h-2&&interior/area>.52)found.push({id,area,x0,y0,X,Y,fill:area/((X-x0+1)*(Y-y0+1))});
 }found.sort((a,b)=>b.area-a.area);return {ids,found:found.slice(0,5)}}
 // A drawn-on-sheet outline is recovered by closing at most a few raster pixels
 // and filling enclosed regions. No long gap is fabricated.
 const barrier=close(pencil,pencilGap);for(let i=0;i<n;i++)if(blocked[i])barrier[i]=0;
 const inkFilled=drawnFill(barrier);let drawn=components(open(inkFilled,2),barrier);
 // A cut-out paper silhouette is recovered independently from perimeter colors.
 const bins=new Map();function border(i){let j=i*4,r=rgba[j],g=rgba[j+1],b=rgba[j+2],key=(r>>4)*256+(g>>4)*16+(b>>4),q=bins.get(key)||[0,0,0,0];q[0]++;q[1]+=r;q[2]+=g;q[3]+=b;bins.set(key,q)}
 for(let x=0;x<w;x+=3){border(x);border((h-1)*w+x)}for(let y=0;y<h;y+=3){border(y*w);border(y*w+w-1)}
 const total=[...bins.values()].reduce((n,v)=>n+v[0],0),bg=[...bins.values()].sort((a,b)=>b[0]-a[0]).slice(0,6).filter(v=>v[0]>total*.025),bgCoverage=bg.reduce((n,v)=>n+v[0],0)/total,colors=bg.map(v=>v.slice(1).map(c=>c/v[0]));
 const foreground=new Uint8Array(n);
 if(bgCoverage>.62){for(let i=0;i<n;i++){if(blocked[i])continue;const j=i*4;let same=false;for(const c of colors)if(Math.max(Math.abs(rgba[j]-c[0]),Math.abs(rgba[j+1]-c[1]),Math.abs(rgba[j+2]-c[2]))<34){same=true;break}if(!same)foreground[i]=1}}
 const paper=components(open(filled(close(foreground,2)),2));const coverage=new Map();for(let i=0;i<n;i++)if(foreground[i]&&paper.ids[i])coverage.set(paper.ids[i],(coverage.get(paper.ids[i])||0)+1);paper.found=paper.found.filter(c=>(coverage.get(c.id)||0)/c.area>.55);
 function paperEvidence(c){
  let checks=0,good=0,steps=0;
  const diff=(a,b)=>Math.max(Math.abs(rgba[4*a]-rgba[4*b]),Math.abs(rgba[4*a+1]-rgba[4*b+1]),Math.abs(rgba[4*a+2]-rgba[4*b+2]));
  for(let y=Math.max(7,c.y0);y<=Math.min(h-8,c.Y);y++)for(let x=Math.max(7,c.x0);x<=Math.min(w-8,c.X);x++){
   const i=y*w+x;if(paper.ids[i]!==c.id)continue;
   for(const d of [-1,1,-w,w]){if(paper.ids[i+d]===c.id||++steps%3)continue;if(blocked[i+3*d]||blocked[i-3*d])continue;
    checks++;const near=diff(i-d,i+2*d),far=diff(i-5*d,i+5*d);
    if(near>=21&&near>=far*.52&&far>=27)good++;
   }
  }
  return checks>=12?good/checks:0;
 }
 // A paper silhouette is valid only with a continuous physical edge.
 // Color alone (e.g. a bright patch) must never create a pattern.
 paper.found=paper.found.map(c=>({...c,edge:paperEvidence(c)})).filter(c=>c.edge>=.62);
 const overlap=(a,b)=>Math.max(0,Math.min(a.X,b.X)-Math.max(a.x0,b.x0)+1)*Math.max(0,Math.min(a.Y,b.Y)-Math.max(a.y0,b.y0)+1)/Math.max(1,Math.min((a.X-a.x0+1)*(a.Y-a.y0+1),(b.X-b.x0+1)*(b.Y-b.y0+1)));
 const largest=paper.found[0];
 if(largest&&largest.fill>.89){const sheet=new Uint8Array(n);for(let i=0;i<n;i++)sheet[i]=+(paper.ids[i]===largest.id);const safe=morph(sheet,Math.max(5,radius),false),restricted=new Uint8Array(n);for(let i=0;i<n;i++)if(safe[i])restricted[i]=pencil[i];const innerBarrier=close(restricted,pencilGap),innerDrawn=components(open(drawnFill(innerBarrier),2),innerBarrier);if(innerDrawn.found[0]&&innerDrawn.found[0].area<largest.area*.86)drawn=innerDrawn}
 const stroke=drawn.found[0],contained=(a,b)=>a&&b&&a.x0>=b.x0-4&&a.X<=b.X+4&&a.y0>=b.y0-4&&a.Y<=b.Y+4;
 // If the outer sheet is rectangular and a clearly enclosed drawing is on
 // it, prefer the drawing; an irregular cut piece retains its actual cut edge.
 let chosen,source,kind;if(preferred==='paper'){chosen=largest;source=paper;kind='paper'}else if(preferred==='drawn'){chosen=stroke;source=drawn;kind='drawn'}else if(largest&&stroke&&contained(stroke,largest)&&stroke.area<largest.area*.88&&largest.fill>.82&&stroke.area>largest.area*.11&&(stroke.X-stroke.x0)>.22*(largest.X-largest.x0)&&(stroke.Y-stroke.y0)>.25*(largest.Y-largest.y0)){chosen=stroke;source=drawn;kind='drawn'}else if(largest){chosen=largest;source=paper;kind='paper';if(stroke&&overlap(stroke,largest)<.65&&stroke.area>largest.area*.18)return {reason:'ambiguous'}}else{chosen=stroke;source=drawn;kind='drawn'}
 if(!chosen)return {reason:'none'};
 if(source.found[1]?.area>chosen.area*.43)return {reason:'ambiguous'};
 let mask=new Uint8Array(n);for(let i=0;i<n;i++)if(source.ids[i]===chosen.id)mask[i]=1;
 // The selected exterior encloses all internal marks, including loops in letters.
 // Fill tiny internal holes before measuring and tracing the lines.
 if(kind==='drawn')mask=filled(mask);
 if(kind==='drawn'){
  // A closed construction cell is not sufficient evidence of the entire
  // pattern. Look for extensive, connected graphite geometry continuing
  // well outside the selected face. Ignore isolated notes and straight
  // measurement leaders; a large missing portion must not be invented.
  const near=morph(mask,Math.max(5,pencilGap+2),true),outsideSeen=new Uint8Array(n),span=Math.max(chosen.X-chosen.x0,chosen.Y-chosen.y0),minor=Math.min(chosen.X-chosen.x0,chosen.Y-chosen.y0);
  function graphite(i){const j=i*4;return pencil[i]&&Math.max(rgba[j],rgba[j+1],rgba[j+2])-Math.min(rgba[j],rgba[j+1],rgba[j+2])<57}
  for(let start=0;start<n;start++){if(outsideSeen[start]||near[start]||!graphite(start))continue;let head=0,tail=1,x0=w,y0=h,X=-1,Y=-1,joined=false;queue[0]=start;outsideSeen[start]=1;
   while(head<tail){const i=queue[head++],x=i%w,y=(i/w)|0;x0=Math.min(x0,x);X=Math.max(X,x);y0=Math.min(y0,y);Y=Math.max(Y,y);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const j=i+dy*w+dx;if(!graphite(j))continue;if(near[j]){joined=true;continue}if(!outsideSeen[j]){outsideSeen[j]=1;queue[tail++]=j}}
   }
   const far=Math.max(chosen.x0-x0,X-chosen.X,chosen.y0-y0,Y-chosen.Y);
   if(joined&&Math.max(X-x0,Y-y0)>span*.32&&Math.min(X-x0,Y-y0)>span*.12&&far>Math.max(16,minor*.23))return {reason:'partial'};
  }
 }
 if(kind==='paper'&&preferred==='auto'&&chosen.fill>.94){
  // A rectangular carrier with a substantial drawing wholly inside it
  // may be an uncut sheet, not a rectangular pattern. Require a closed
  // drawn outline or explicit confirmation of cut-paper mode.
  const insideSheet=morph(mask,Math.max(8,Math.round(Math.min(chosen.X-chosen.x0,chosen.Y-chosen.y0)*.035)),false);
  let density=0,borderInk=0,x0=w,y0=h,X=-1,Y=-1;
  for(let y=chosen.y0;y<=chosen.Y;y++)for(let x=chosen.x0;x<=chosen.X;x++){const i=y*w+x;if(!mask[i]||!pencil[i])continue;if(!insideSheet[i]){borderInk++;continue}density++;x0=Math.min(x0,x);X=Math.max(X,x);y0=Math.min(y0,y);Y=Math.max(Y,y)}
  if(density>chosen.area*.003&&X-x0>(chosen.X-chosen.x0)*.42&&Y-y0>(chosen.Y-chosen.y0)*.42&&borderInk<density*.04)return {reason:'partial'};
 }

 function polyArea(p){let a=0;for(let i=0,j=p.length-1;i<p.length;j=i++)a+=p[j].x*p[i].y-p[j].y*p[i].x;return Math.abs(a/2)}
 // Trace only the selected component's exterior lattice edges; keep holes for
 // internal geometry rather than replacing the exterior with its convex hull.
 const edges=new Map(),sw=w+1;function edge(a,b){let list=edges.get(a);if(list)list.push(b);else edges.set(a,[b])}
 for(let y=chosen.y0;y<=chosen.Y;y++)for(let x=chosen.x0;x<=chosen.X;x++){let i=y*w+x;if(!mask[i])continue;let a=y*sw+x,b=a+1,c=b+sw,d=a+sw;if(!mask[i-w])edge(a,b);if(!mask[i+1])edge(b,c);if(!mask[i+w])edge(c,d);if(!mask[i-1])edge(d,a)}
 let outline=[],best=0;while(edges.size){let start=edges.keys().next().value,k=start,p=[];for(let j=0;j<Math.min(4*n,200000);j++){const q=edges.get(k);if(!q?.length)break;p.push({x:k%sw,y:(k/sw)|0});let v=q.pop();if(!q.length)edges.delete(k);k=v;if(k===start){const a=polyArea(p);if(a>best){best=a;outline=p}break}}}
 if(outline.length<12||best<chosen.area*.8)return {reason:'none'};
 if(kind==='drawn'){
  let hits=0,trials=0;
  for(let j=0;j<outline.length;j+=Math.max(1,Math.floor(outline.length/400))){let {x,y}=outline[j],ok=false;trials++;for(let dy=-5;dy<=5&&!ok;dy++)for(let dx=-5;dx<=5;dx++){const X=x+dx,Y=y+dy;if(X>=0&&X<w&&Y>=0&&Y<h&&pencil[Y*w+X]){ok=true;break}}if(ok)hits++}
  if(trials<12||hits/trials<.80)return {reason:'none'};
 }
 function smooth(p,closed,span=3){let q=[],N=p.length;for(let i=0;i<N;i++){if(!closed&&(i<span||i>=N-span)){q.push(p[i]);continue}const j=(i-span+N)%N,k=(i+span)%N,a=p[j],b=p[i],c=p[k],ux=b.x-a.x,uy=b.y-a.y,vx=c.x-b.x,vy=c.y-b.y,cos=(ux*vx+uy*vy)/(Math.hypot(ux,uy)*Math.hypot(vx,vy)||1);if(cos<.72){q.push(b);continue}let x=0,y=0,wt=0;for(let t=-span;t<=span;t++){const p0=p[(i+t+N)%N],m=span+1-Math.abs(t);x+=p0.x*m;y+=p0.y*m;wt+=m}q.push({x:x/wt,y:y/wt})}return q}
 function simplify(p,tol){if(p.length<3)return p.slice();const keep=new Uint8Array(p.length);keep[0]=keep[p.length-1]=1;const todo=[[0,p.length-1]];while(todo.length){let[a,b]=todo.pop(),u=p[a],v=p[b],dx=v.x-u.x,dy=v.y-u.y,l=dx*dx+dy*dy,max=tol*tol,k=-1;for(let i=a+1;i<b;i++){const q=p[i],t=l?Math.max(0,Math.min(1,((q.x-u.x)*dx+(q.y-u.y)*dy)/l)):0,e=(q.x-u.x-dx*t)**2+(q.y-u.y-dy*t)**2;if(e>max){max=e;k=i}}if(k>=0){keep[k]=1;todo.push([a,k],[k,b])}}return p.filter((_,i)=>keep[i])}
 function simplifyClosed(p,tol){let k=0,m=0;for(let i=1;i<p.length;i++){let v=(p[i].x-p[0].x)**2+(p[i].y-p[0].y)**2;if(v>m){m=v;k=i}}return [...simplify(p.slice(0,k+1),tol).slice(0,-1),...simplify(p.slice(k).concat(p[0]),tol).slice(0,-1)]}
 // A raster stair is not a real corner. Fair the centerline at a scale
 // larger than a pixel, while retaining corners that persist at two scales
 // and keeping each sample within a bounded distance of the observed edge.
 const refPixels=reference.reduce((a,p,i)=>a+Math.hypot(p.x-reference[(i+1)%4].x,p.y-reference[(i+1)%4].y),0)/4;
 const fitTol=Math.max(1.2,Math.min(3.0,refPixels*.014)),gapLimit=Math.max(4,Math.min(8,refPixels*.06));
 function fairContour(p){
  const N=p.length;if(N<28)return p.slice();
  const span=Math.max(4,Math.min(12,Math.round(refPixels*.05)));
  const get=i=>p[(i+N*2)%N],V=(a,b)=>({x:b.x-a.x,y:b.y-a.y}),cos=(a,b)=>(a.x*b.x+a.y*b.y)/(Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y)||1);
  const q=p.map((b,i)=>{
   const a=get(i-span),c=get(i+span),a2=get(i-2*span),c2=get(i+2*span);
   // Real corners turn in the same direction at both scales. Local pixel
   // steps and short hooks do not meet both conditions.
   const u=V(a,b),v=V(b,c),U=V(a2,b),W=V(b,c2),turn=(u.x*v.y-u.y*v.x)*(U.x*W.y-U.y*W.x);
   if(turn>0&&cos(u,v)<.40&&cos(U,W)<.68&&Math.hypot(u.x,u.y)>span*.45&&Math.hypot(v.x,v.y)>span*.45)return b;
   let x=0,y=0,weight=0;
   for(let j=-span;j<=span;j++){const w=span+1-Math.abs(j),r=get(i+j);x+=w*r.x;y+=w*r.y;weight+=w}
   x/=weight;y/=weight;const d=Math.hypot(x-b.x,y-b.y),k=Math.min(1,fitTol/Math.max(d,1e-7));
   return {x:b.x+(x-b.x)*k,y:b.y+(y-b.y)*k};
  });
  return q;
 }
 // Interpolate only gentle turns of the simplified outline. Keep straight
 // spans exactly straight and preserve corners; do not extrapolate outside
 // the measured trace. The CAD pattern remains a closed editable polygon.
 function fairSamples(p){
  let q=[],N=p.length;if(N<5||N>550)return p;
  const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const vec=(a,b)=>({x:b.x-a.x,y:b.y-a.y}),dot=(a,b)=>(a.x*b.x+a.y*b.y)/(Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y)||1);
  for(let i=0;i<N;i++){const a=p[(i+N-1)%N],b=p[i],c=p[(i+1)%N],d=p[(i+2)%N],u=vec(a,b),v=vec(b,c),t=vec(c,d),l=near(b,c);
   q.push(b);if(l<5||l>refPixels*.75||dot(u,v)<.78||dot(v,t)<.78)continue;
   const bend=Math.max(Math.abs(u.x*v.y-u.y*v.x)/(Math.hypot(u.x,u.y)*Math.hypot(v.x,v.y)||1),Math.abs(v.x*t.y-v.y*t.x)/(Math.hypot(v.x,v.y)*Math.hypot(t.x,t.y)||1));
   if(bend<.065)continue;const m1=vec(a,c),m2=vec(b,d),L1=Math.hypot(m1.x,m1.y)||1,L2=Math.hypot(m2.x,m2.y)||1,steps=Math.min(4,Math.max(2,Math.ceil(l/7))),extra=[];let safe=true;
   for(let j=1;j<steps;j++){let f=j/steps,f2=f*f,f3=f2*f,a0=2*f3-3*f2+1,a1=f3-2*f2+f,a2=-2*f3+3*f2,a3=f3-f2,x=a0*b.x+a2*c.x+l*(a1*m1.x/L1+a3*m2.x/L2),y=a0*b.y+a2*c.y+l*(a1*m1.y/L1+a3*m2.y/L2);
    if(Math.hypot(x-b.x-f*v.x,y-b.y-f*v.y)>fitTol*.8){safe=false;break}extra.push({x,y})
   }if(safe)q.push(...extra);
  }return q.length<=1600?q:p;
 }
 // Estimate the center of a drawn contour rather than treating the outside
 // of its ink width as extra fabric. Never infer a seam allowance.
 let strokeInset=0;
 if(kind==='drawn'){let widths=[];for(let i=0;i<outline.length;i+=Math.max(6,Math.floor(outline.length/110))){let p=outline[i],a=outline[(i+outline.length-5)%outline.length],b=outline[(i+5)%outline.length],dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);if(!L)continue;let nx=-dy/L,ny=dx/L,k=0;for(let j=1;j<=12;j++){let x=Math.floor(p.x+nx*j),y=Math.floor(p.y+ny*j);if(x<0||y<0||x>=w||y>=h||!barrier[y*w+x])break;k=j}if(k)widths.push(k)}widths.sort((a,b)=>a-b);strokeInset=Math.min(3,(widths[Math.floor(widths.length/2)]||2)*.5);}
 outline=smooth(outline,true,kind==='drawn'?5:3);
 if(strokeInset)outline=outline.map((p,i)=>{let a=outline[(i+outline.length-4)%outline.length],b=outline[(i+4)%outline.length],dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;return {x:p.x-dy/L*strokeInset,y:p.y+dx/L*strokeInset}});
 outline=kind==='drawn'?fairSamples(simplifyClosed(fairContour(outline),fitTol)):simplifyClosed(outline,.8);if(outline.length>1600)outline=simplifyClosed(outline,1.4);if(outline.length>1800||outline.length<3)return {reason:'complex'};
 // Build a mask of internal ink, suppressing the already recovered border.
 // Keep crossing construction lines, centerlines, curves and isolated dots.
 const inner=morph(mask,Math.max(3,Math.ceil(strokeInset*2+1)),false),trace=new Uint8Array(n),weakExtra=new Uint8Array(n),cleanInk=pencil.slice(),strength=ridge.slice();let inkCount=0;
 // Integrals are built only AFTER choosing a contour and only for its
 // bounding box. Smaller patterns no longer allocate four full-photo grids.
 const bx=chosen.x0,by=chosen.y0,BX=chosen.X+1,BY=chosen.Y+1,stride=BX-bx+1,S=stride*(BY-by+1);
 const R=new Uint32Array(S),G=new Uint32Array(S),B=new Uint32Array(S),Nmask=new Uint32Array(S);
 const sum=(A,x,y,X,Y)=>{x=Math.max(bx,x)-bx;y=Math.max(by,y)-by;X=Math.min(BX,X)-bx;Y=Math.min(BY,Y)-by;return A[Y*stride+X]-A[y*stride+X]-A[Y*stride+x]+A[y*stride+x]};
 for(let y=1;y<BY-by+1;y++){let r=0,g=0,b=0,n0=0;for(let x=1;x<stride;x++){let pix=(by+y-1)*w+bx+x-1,j=pix*4,i=y*stride+x;if(mask[pix]){r+=rgba[j];g+=rgba[j+1];b+=rgba[j+2];n0++}R[i]=R[i-stride]+r;G[i]=G[i-stride]+g;B[i]=B[i-stride]+b;Nmask[i]=Nmask[i-stride]+n0}}
 for(let y=chosen.y0;y<=chosen.Y;y++)for(let x=chosen.x0;x<=chosen.X;x++){const i=y*w+x;if(!inner[i])continue;const j=i*4,x0=Math.max(0,x-radius),y0=Math.max(0,y-radius),X=Math.min(w,x+radius+1),Y=Math.min(h,y+radius+1),a=sum(Nmask,x0,y0,X,Y);if(a<12)continue;const mr=sum(R,x0,y0,X,Y)/a,mg=sum(G,x0,y0,X,Y)/a,mb=sum(B,x0,y0,X,Y)/a,dr=mr-rgba[j],dg=mg-rgba[j+1],db=mb-rgba[j+2],lum=.299*mr+.587*mg+.114*mb,dark=.299*dr+.587*dg+.114*db,chroma=Math.max(0,Math.max(rgba[j],rgba[j+1],rgba[j+2])-Math.min(rgba[j],rgba[j+1],rgba[j+2])-(Math.max(mr,mg,mb)-Math.min(mr,mg,mb))),v=Math.max(dark,chroma*.78,lum<115?-dark*.85:0);strength[i]=Math.min(255,Math.max(0,Math.round(v*3.5)));cleanInk[i]=+(v>=threshold);if(cleanInk[i])trace[i]=1;else if(pencil[i]&&v>=Math.max(2,faint*.65))weakExtra[i]=1;if(trace[i]||weakExtra[i])strength[i]=Math.max(strength[i],ridge[i])}
 // On cut paper, preserve strong color/ink centerlines instead of
 // spreading them into neighboring faint responses. Add only independent
 // weak strokes. Drawn contours may need all coherent graphite evidence.
 if(kind==='drawn'){for(let i=0;i<n;i++)if(weakExtra[i])trace[i]=cleanInk[i]=1}
 else{
  const nearStrong=morph(trace,3,true),seenWeak=new Uint8Array(n);
  for(let seed=0;seed<n;seed++){if(!weakExtra[seed]||seenWeak[seed])continue;let head=0,tail=1,attached=false;queue[0]=seed;seenWeak[seed]=1;
   while(head<tail){const i=queue[head++];if(nearStrong[i])attached=true;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const j=i+dy*w+dx;if(weakExtra[j]&&!seenWeak[j]){seenWeak[j]=1;queue[tail++]=j}}}
   if(!attached&&tail>=6)for(let k=0;k<tail;k++)trace[queue[k]]=cleanInk[queue[k]]=1;
  }
 }
 const snapshot=trace.slice();
 for(let y=chosen.y0;y<=chosen.Y;y++)for(let x=chosen.x0;x<=chosen.X;x++){let i=y*w+x;if(trace[i]&&snapshot[i-1]+snapshot[i+1]+snapshot[i-w]+snapshot[i+w]+snapshot[i-w-1]+snapshot[i-w+1]+snapshot[i+w-1]+snapshot[i+w+1]<2)trace[i]=cleanInk[i]=0;inkCount+=trace[i]}
 if(inkCount>chosen.area*.34)return {reason:'texture'};
 // Geometry-oriented annotation filter (not OCR). Inspect disconnected ink
 // components; small compact glyphs that form a nearby row are likely text.
 // Keep long strokes, connected guides, isolated points and isolated short
 // straight marks. Never remove all short marks indiscriminately.
 const inkSeen=new Uint8Array(n),glyphs=[],refSide=reference.reduce((sum,p,i)=>sum+Math.hypot(p.x-reference[(i+1)%4].x,p.y-reference[(i+1)%4].y),0)/4;
 const glyphMax=Math.max(11,Math.min(44,Math.min(chosen.X-chosen.x0,chosen.Y-chosen.y0)*.125,refSide*.19));
 for(let y=chosen.y0;y<=chosen.Y;y++)for(let x=chosen.x0;x<=chosen.X;x++){
  const seed=y*w+x;if(!trace[seed]||inkSeen[seed])continue;let head=0,tail=1,x0=x,X=x,y0=y,Y=y;queue[0]=seed;inkSeen[seed]=1;
  while(head<tail){const i=queue[head++],u=i%w,v=(i/w)|0;x0=Math.min(x0,u);X=Math.max(X,u);y0=Math.min(y0,v);Y=Math.max(Y,v);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const j=i+dy*w+dx;if(trace[j]&&!inkSeen[j]){inkSeen[j]=1;queue[tail++]=j}}
  }
  const W=X-x0+1,H=Y-y0+1;
  if(Math.max(W,H)<=glyphMax&&tail>=4&&glyphs.length<3000)glyphs.push({x:x0,y:y0,X,Y,W,H,p:queue.slice(0,tail),letter:Math.min(W,H)>=4&&Math.min(W,H)>=.26*Math.max(W,H)&&tail>=8&&tail/(W*H)<.85,drop:false});
 }
 // Only neighboring compact glyphs count as an annotation. A solitary dot,
 // short line or tiny loop may instead be a legitimate registration mark.
 glyphs.sort((a,b)=>a.x-b.x);
 let excludedLabels=0;
 for(let i=0;i<glyphs.length;i++){const a=glyphs[i];if(!a.letter)continue;for(let j=i+1;j<glyphs.length;j++){const b=glyphs[j];const dx=b.x-a.X;if(dx>glyphMax*.55)break;if(!b.letter)continue;const dy=Math.max(a.y-b.Y,b.y-a.Y,0),overlapY=Math.min(a.Y,b.Y)-Math.max(a.y,b.y)+1;
   if(dx>=-glyphMax*.5&&dy<=glyphMax*.3&&overlapY>=Math.min(a.H,b.H)*.35&&Math.max(a.H,b.H)<=2.6*Math.min(a.H,b.H)){a.drop=b.drop=true}
  }}
 // Include punctuation/number strokes immediately adjoining a recognized cluster.
 for(let i=0;i<glyphs.length;i++){const a=glyphs[i];if(!a.drop)continue;for(let j=i-1;j>=0&&a.x-glyphs[j].x<glyphMax*1.65;j--){const b=glyphs[j];if(!b.letter&&a.x-b.X<=glyphMax*.35&&Math.max(a.y-b.Y,b.y-a.Y,0)<=glyphMax*.25)b.drop=true}for(let j=i+1;j<glyphs.length&&glyphs[j].x-a.X<glyphMax*.4;j++){const b=glyphs[j];if(!b.letter&&Math.max(a.y-b.Y,b.y-a.Y,0)<=glyphMax*.25)b.drop=true}}
 for(const a of glyphs)if(a.drop){excludedLabels++;for(const i of a.p)if(trace[i]){trace[i]=0;inkCount--}}

 // Keep candidate handwriting regions, including notes just outside the
 // piece. They are separate from geometry and are passed to the OCR layer.
 // A small candidate is evidence, not an asserted character or measurement.
 const textBoxes=[],labelSeen=new Uint8Array(n),labelOuter=morph(mask,3,true),labelInner=morph(mask,3,false),labelPad=Math.max(18,Math.min(145,Math.round(refPixels*.85))),labelMax=Math.max(15,Math.min(56,glyphMax*1.6));
 const lx=Math.max(2,bx-labelPad),ly=Math.max(2,by-labelPad),lX=Math.min(w-3,BX+labelPad),lY=Math.min(h-3,BY+labelPad);
 const labelPixel=i=>pencil[i]&&!blocked[i]&&!(labelOuter[i]&&!labelInner[i]);
 function labelNear(c){if(inside(outline,c.x,c.y))return true;let best=Infinity;for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length],dx=b.x-a.x,dy=b.y-a.y,L=dx*dx+dy*dy,t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/(L||1)));best=Math.min(best,(c.x-a.x-dx*t)**2+(c.y-a.y-dy*t)**2)}return best<labelPad*labelPad}
 for(let y=ly;y<=lY;y++)for(let x=lx;x<=lX;x++){let seed=y*w+x;if(labelSeen[seed]||!labelPixel(seed))continue;let head=0,tail=1,x0=x,y0=y,X=x,Y=y,sx=0,sy=0,sxx=0,syy=0,sxy=0;queue[0]=seed;labelSeen[seed]=1;
  while(head<tail){let i=queue[head++],u=i%w,v=(i/w)|0;x0=Math.min(x0,u);X=Math.max(X,u);y0=Math.min(y0,v);Y=Math.max(Y,v);sx+=u;sy+=v;sxx+=u*u;syy+=v*v;sxy+=u*v;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;let j=i+dy*w+dx;if(labelPixel(j)&&!labelSeen[j]){labelSeen[j]=1;queue[tail++]=j}}}
  const W=X-x0+1,H=Y-y0+1;if(tail<7||W<2||H<3||W>labelMax*5||H>labelMax*2||!labelNear({x:(x0+X)/2,y:(y0+Y)/2}))continue;
  const vx=sxx/tail-(sx/tail)**2,vy=syy/tail-(sy/tail)**2,xy=sxy/tail-sx*sy/(tail*tail),spread=Math.sqrt(Math.max(0,(vx-vy)**2+4*xy*xy)),lineLike=(vx+vy-spread)/Math.max(1e-9,vx+vy+spread)<.032;const density=tail/(W*H),outside=!inside(outline,(x0+X)/2,(y0+Y)/2),compact=Math.min(W,H)>=3&&Math.min(W,H)/Math.max(W,H)>.18&&density<.94;
  // Compact letters, short connected words and possible isolated digits.
  // Long construction strokes and solid isolated dots are not OCR regions.
  if((lineLike&&!outside)||Math.max(W,H)<=10&&density>.42)continue;
  if(!compact&&!(outside&&H>=5&&W>=2&&H<=labelMax&&W<=labelMax&&density<.94))continue;
  if(textBoxes.length<220)textBoxes.push({x:x0,y:y0,X,Y,priority:outside?1:0});
 }
 // The earlier geometry filter already identified adjacent glyphs. Make
 // sure those regions are not discarded even when graphite is very faint.
 for(const q of glyphs)if(q.drop)textBoxes.push({x:q.x,y:q.y,X:q.X,Y:q.Y,priority:3});
 textBoxes.sort((a,b)=>b.priority-a.priority||a.y-b.y||a.x-b.x);
 const labels=[];
 for(const a of textBoxes){let best=-1;for(let j=0;j<labels.length;j++){const b=labels[j],overlap=Math.min(a.Y,b.Y)-Math.max(a.y,b.y)+1,A=a.Y-a.y+1,B=b.Y-b.y+1,dx=Math.max(a.x-b.X,b.x-a.X,0);if(overlap>=Math.min(A,B)*.28&&dx<=Math.max(5,labelMax*.45)&&Math.max(a.X,b.X)-Math.min(a.x,b.x)<labelMax*6&&Math.max(a.Y,b.Y)-Math.min(a.y,b.y)<labelMax*2){best=j;break}}if(best>=0){const b=labels[best];b.x=Math.min(a.x,b.x);b.y=Math.min(a.y,b.y);b.X=Math.max(a.X,b.X);b.Y=Math.max(a.Y,b.Y);b.priority=Math.max(a.priority,b.priority)}else if(labels.length<48)labels.push({...a})}
 const annotationRegions=labels.sort((a,b)=>b.priority-a.priority||a.y-b.y||a.x-b.x).slice(0,28).map((a,i)=>({id:i+1,x:Math.max(0,a.x-3),y:Math.max(0,a.y-3),X:Math.min(w,a.X+4),Y:Math.min(h,a.Y+4)}));
 // Display enhanced original pixels without altering coordinates or inventing missing strokes.
 const enhanced=new Uint8ClampedArray(n*4);for(let i=0;i<n;i++){const j=i*4;if(mask[i]){const dark=cleanInk[i]?Math.max(8,85-strength[i]*.32):Math.max(165,250-strength[i]*.8);enhanced[j]=enhanced[j+1]=enhanced[j+2]=dark;enhanced[j+3]=255}else{enhanced[j]=rgba[j];enhanced[j+1]=rgba[j+1];enhanced[j+2]=rgba[j+2];enhanced[j+3]=255}}
 // Zhang-Suen thinning with a fixed work bound. Only the selected bounding box.
 const remove=new Int32Array(Math.max(1,inkCount));let changed=true,passes=0;
 for(;changed&&passes<36;passes++){changed=false;for(let phase=0;phase<2;phase++){let count=0;for(let y=Math.max(1,chosen.y0);y<=Math.min(h-2,chosen.Y);y++)for(let x=Math.max(1,chosen.x0);x<=Math.min(w-2,chosen.X);x++){const i=y*w+x;if(!trace[i])continue;const a=trace[i-w],b=trace[i-w+1],c=trace[i+1],d=trace[i+w+1],e=trace[i+w],f=trace[i+w-1],g=trace[i-1],j=trace[i-w-1],N=a+b+c+d+e+f+g+j;if(N<2||N>6)continue;const t=(!a&&b)+(!b&&c)+(!c&&d)+(!d&&e)+(!e&&f)+(!f&&g)+(!g&&j)+(!j&&a);if(t!==1)continue;if(phase===0?a*c*e===0&&c*e*g===0:a*c*g===0&&a*e*g===0)remove[count++]=i}if(count){changed=true;for(let k=0;k<count;k++)trace[remove[k]]=0}}}
 const deg=new Uint8Array(n),seen=new Uint8Array(n),dirs=[[-1,0],[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1]];
 function neighbor(i,k){const y=(i/w)|0,x=i-y*w,[dy,dx]=dirs[k],nx=x+dx,ny=y+dy;if(nx<1||nx>=w-1||ny<1||ny>=h-1)return -1;const j=ny*w+nx;if(!trace[j])return -1;if(dx&&dy&&(trace[y*w+nx]||trace[ny*w+x]))return -1;return j}
 for(let i=0;i<n;i++)if(trace[i])for(let k=0;k<8;k++)if(neighbor(i,k)>=0)deg[i]++;
 let paths=[],limited=changed;
 function walk(start,k){let p=[start],cur=start,closed=false;for(let j=0;j<n;j++){const v=neighbor(cur,k);if(v<0||(seen[cur]&(1<<k)))break;seen[cur]|=1<<k;seen[v]|=1<<((k+4)%8);p.push(v);if(v===start){closed=true;break}if(deg[v]!==2)break;let d=-1;for(let a=0;a<8;a++)if(neighbor(v,a)>=0&&!(seen[v]&(1<<a))){d=a;break}if(d<0)break;cur=v;k=d}return {p,closed}}
 for(let pass=0;pass<2;pass++)for(let i=0;i<n;i++)if(trace[i]&&(pass?deg[i]===2:deg[i]!==2))for(let k=0;k<8;k++){if(neighbor(i,k)<0||(seen[i]&(1<<k)))continue;let p=walk(i,k);if(p.p.length>=4){if(paths.length<2200)paths.push(p);else limited=true}}
 // Pair branches at intersections by their local direction. All other branches
 // stay independent; do not turn an X crossing into four short unrelated lines.
 const ends=new Map();function offer(id,head){const p=paths[id].p,key=head?p[0]:p[p.length-1];let a=ends.get(key);if(!a)ends.set(key,a=[]);a.push({id,head})}
 for(let i=0;i<paths.length;i++)if(!paths[i].closed){offer(i,true);offer(i,false)}
 const partner=new Map(),point=i=>({x:i%w+.5,y:((i/w)|0)+.5}),dir=e=>{const p=paths[e.id].p,N=p.length,a=point(e.head?p[0]:p[N-1]),b=point(e.head?p[Math.min(5,N-1)]:p[Math.max(0,N-6)]),L=Math.hypot(b.x-a.x,b.y-a.y)||1;return {x:(b.x-a.x)/L,y:(b.y-a.y)/L}},key=e=>e.id*2+(e.head?0:1);
 for(const es of ends.values()){let pairs=[];for(let a=0;a<es.length;a++)for(let b=a+1;b<es.length;b++){if(es[a].id===es[b].id)continue;const u=dir(es[a]),v=dir(es[b]),d=u.x*v.x+u.y*v.y;if(d<-.75)pairs.push([d,es[a],es[b]])}pairs.sort((a,b)=>a[0]-b[0]);for(const [,a,b] of pairs)if(!partner.has(key(a))&&!partner.has(key(b))){partner.set(key(a),b);partner.set(key(b),a)}}
 const used=new Uint8Array(paths.length),joined=[];
 function chain(id,head){let result=[],start=id,closed=false;for(let k=0;k<=paths.length;k++){if(used[id]){closed=id===start;break}used[id]=1;let p=paths[id].p.slice();if(!head)p.reverse();for(let j=result.length?1:0;j<p.length;j++)result.push(p[j]);if(paths[id].closed){closed=true;break}const next=partner.get(id*2+(head?1:0));if(!next)break;id=next.id;head=next.head}if(closed&&result[0]===result[result.length-1])result.pop();return {p:result,closed}}
 for(let i=0;i<paths.length;i++)if(!used[i]&&(!partner.has(i*2)||!partner.has(i*2+1)))joined.push(chain(i,!partner.has(i*2)));
 for(let i=0;i<paths.length;i++)if(!used[i])joined.push(chain(i,true));
 // Small breaks in a pencil stroke are often caused by glare, texture
 // or JPEG sampling. Match endpoints spatially and by tangent, not nearest
 // position alone. Longer gaps need weak raster evidence along the bridge.
 function stitchBroken(input){
  const candidates=[],cells=new Map(),cell=gapLimit,links=new Map();
  function endpoint(v,id,head){const p=v.p,N=p.length,at=point(head?p[0]:p[N-1]),toward=point(head?p[Math.min(8,N-1)]:p[Math.max(0,N-9)]),dx=toward.x-at.x,dy=toward.y-at.y,L=Math.hypot(dx,dy);if(L<3)return;return {id,head,at,u:{x:dx/L,y:dy/L},key:id*2+(head?0:1)}}
  for(let i=0;i<input.length;i++){const v=input[i];if(v.closed||v.p.length<6)continue;for(const a of [endpoint(v,i,true),endpoint(v,i,false)])if(a){const k=Math.floor(a.at.x/cell)+','+Math.floor(a.at.y/cell),arr=cells.get(k)||[];arr.push(a);cells.set(k,arr);candidates.push(a)}}
  const eligible=[];
  for(const a of candidates){let ax=Math.floor(a.at.x/cell),ay=Math.floor(a.at.y/cell);
   for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(const b of cells.get((ax+u)+','+(ay+v))||[]){
    if(a.id===b.id||a.key>=b.key)continue;const dx=b.at.x-a.at.x,dy=b.at.y-a.at.y,d=Math.hypot(dx,dy);if(d<.2||d>gapLimit)continue;const ux=dx/d,uy=dy/d,A=-(a.u.x*ux+a.u.y*uy),B=b.u.x*ux+b.u.y*uy,match=-(a.u.x*b.u.x+a.u.y*b.u.y);
    if(A<.68||B<.68||match<.76)continue;
    let seen=0,checked=0,ok=true;
    for(let t=.2;t<.95;t+=.2){let x=Math.floor(a.at.x+dx*t),y=Math.floor(a.at.y+dy*t),i=y*w+x;if(!mask[i]||blocked[i]){ok=false;break}checked++;let e=0;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)e=Math.max(e,ridge[i+j*w+k]);if(e>=13)seen++}
    const exactContinuation=d<=6.1&&A>.94&&B>.94&&match>.94&&input[a.id].p.length>=15&&input[b.id].p.length>=15;
    if(!ok||d>3.2&&seen<Math.ceil(checked*.34)&&!exactContinuation)continue;
    eligible.push({a,b,score:d+(3-A-B-match)*gapLimit*.6});
   }
  }
  eligible.sort((a,b)=>a.score-b.score);const best=new Map();for(const e of eligible)for(const q of [e.a,e.b]){let old=best.get(q.key);if(!old)best.set(q.key,{e,ambiguous:false});else if(e.score-old.e.score<.5)old.ambiguous=true}
  for(const e of eligible){if(links.has(e.a.key)||links.has(e.b.key)||best.get(e.a.key)?.e!==e||best.get(e.b.key)?.e!==e||best.get(e.a.key)?.ambiguous||best.get(e.b.key)?.ambiguous)continue;links.set(e.a.key,e.b);links.set(e.b.key,e.a)}
  const used=new Uint8Array(input.length),out=[];
  function combine(id,head){let p=[],closed=false,start=id;for(let j=0;j<=input.length;j++){if(used[id]){closed=id===start;break}used[id]=1;const v=input[id],q=head?v.p:[...v.p].reverse();p.push(...q);if(v.closed){closed=true;break}const next=links.get(id*2+(head?1:0));if(!next)break;id=next.id;head=next.head}return {p,closed}}
  for(let i=0;i<input.length;i++)if(!used[i]&&(!links.has(i*2)||!links.has(i*2+1)))out.push(combine(i,!links.has(i*2)));
  for(let i=0;i<input.length;i++)if(!used[i])out.push(combine(i,true));return out;
 }
 const cleanPaths=stitchBroken(joined);
 let vectors=[],totalPoints=0;
 for(const v of cleanPaths){if(v.p.length<6)continue;const pts=smooth(v.p.map(point),v.closed,3),p=v.closed?simplifyClosed(pts,.7):simplify(pts,kind==='drawn'?Math.max(1.2,fitTol*.7):1.2);if(p.length<(v.closed?3:2))continue;
  let curved=!v.closed&&p.length>=3,sharp=false;for(let i=1;i<p.length-1;i++){const a=p[i-1],b=p[i],c=p[i+1],ux=b.x-a.x,uy=b.y-a.y,vx=c.x-b.x,vy=c.y-b.y,cos=(ux*vx+uy*vy)/(Math.hypot(ux,uy)*Math.hypot(vx,vy)||1);if(cos<.57){sharp=true;break}}
  if(totalPoints+p.length>16000||vectors.length>=500){limited=true;break}totalPoints+=p.length;vectors.push({p,closed:v.closed,curved:curved&&!sharp});
 }
 // Preserve isolated compact dots as geometric marks (not a guessed drill diameter).
 for(let i=0;i<n&&vectors.length<500;i++)if(trace[i]&&deg[i]===0){let count=0;const x=i%w,y=(i/w)|0;for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){const j=(y+v)*w+x+u;if(j>=0&&j<n&&inner[j]&&cleanInk[j])count++}if(count>=5)vectors.push({p:[point(i)],closed:false,curved:false})}
 return {reason:'ok',kind,outline,paths:vectors,enhanced,limited,inkCount,strokeInset,excludedLabels,annotationRegions};
}
`;
