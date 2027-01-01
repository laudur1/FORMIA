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
  // A filled cell enclosed by pencil can also be a connected quad.
  // Require a real material/color transition away from the thin outline.
  const mid={x:corners.reduce((a,p)=>a+p.x,0)/4,y:corners.reduce((a,p)=>a+p.y,0)/4};
  const pix=(x,y)=>{x=Math.max(0,Math.min(w-1,Math.round(x)));y=Math.max(0,Math.min(h-1,Math.round(y)));let j=(y*w+x)*4;return [rgba[j],rgba[j+1],rgba[j+2]]};
  let material=0;
  for(let e=0;e<4;e++){const p=corners[e],q=corners[(e+1)%4],dx=q.x-p.x,dy=q.y-p.y,L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L,sgn=(mid.x-(p.x+q.x)/2)*nx+(mid.y-(p.y+q.y)/2)*ny>=0?1:-1,offset=Math.max(3,Math.min(10,L*.055));
   let diffs=[],sum=[0,0,0];for(let t=.16;t<.87;t+=.085){let x=p.x+dx*t,y=p.y+dy*t,a=pix(x+sgn*nx*offset,y+sgn*ny*offset),b=pix(x-sgn*nx*offset,y-sgn*ny*offset),d=a.map((v,i)=>v-b[i]);diffs.push(d);for(let k=0;k<3;k++)sum[k]+=d[k]}
   sum=sum.map(z=>z/diffs.length);let m=Math.hypot(...sum);
   if(m>=10&&diffs.filter(z=>(z[0]*sum[0]+z[1]*sum[1]+z[2]*sum[2])/m>=6).length/diffs.length>=.66)material++;
  }
  if(material<3)continue;
  const color=Math.max(r,g,b)-Math.min(r,g,b),score=(qa/a)*.4+Math.min(1,tail/qa)*.25+(1-angle)*.25+Math.min(1,color/120)*.1;
  out.push({p:corners,score,area:qa});if(out.length>24){out.sort((a,b)=>b.score-a.score);out.length=12}
 }
 // Second pass: a pale reference on shaded paper may not be a single
 // RGB component. Detect four sustained material transitions instead.
 // Only run this bounded search when the faster region detector failed.
 if(!out.length){
  const k=Math.min(1,800/Math.max(w,h)),W=Math.round(w*k),H=Math.round(h*k),N=W*H,S=W+1;
  if(W>=28&&H>=28){
   const L=new Float32Array(N),U=new Float32Array(N),V=new Float32Array(N);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let p=(Math.min(h-1,Math.floor((y+.5)*h/H))*w+Math.min(w-1,Math.floor((x+.5)*w/W)))*4,r=rgba[p],g=rgba[p+1],b=rgba[p+2],m=(r+g+b)/3,i=y*W+x;
    L[i]=m;U[i]=180*(r-b)/Math.max(50,m);V[i]=180*(g-b)/Math.max(50,m);
   }
   function integral(A){let z=new Float64Array(S*(H+1));for(let y=1;y<=H;y++){let sum=0;for(let x=1;x<=W;x++){sum+=A[(y-1)*W+x-1];z[y*S+x]=sum+z[(y-1)*S+x]}}return z}
   const A=integral(L),B=integral(U),C=integral(V),mean=(M,x,y,X,Y)=>(M[Y*S+X]-M[y*S+X]-M[Y*S+x]+M[y*S+x])/((X-x)*(Y-y));
   const Xedge=new Float32Array(N),Yedge=new Float32Array(N);
   function grad(x,y,vertical){
    const a=vertical?[x-5,y-2,x-1,y+3]:[x-2,y-5,x+3,y-1],b=vertical?[x+1,y-2,x+5,y+3]:[x-2,y+1,x+3,y+5];
    return Math.hypot(mean(A,...b)-mean(A,...a),1.2*(mean(B,...b)-mean(B,...a)),.7*(mean(C,...b)-mean(C,...a)));
   }
   for(let y=5;y<H-5;y++)for(let x=5;x<W-5;x++){let i=y*W+x;Xedge[i]=grad(x,y,true);Yedge[i]=grad(x,y,false)}
   function runs(vert){
    const M=vert?W:H,T=vert?H:W,edge=vert?Xedge:Yedge,at=(p,t)=>vert?edge[t*W+p]:edge[p*W+t],found=[],minRun=Math.max(22,Math.round(Math.min(W,H)*.045));
    for(let p=7;p<M-7;p++){
     let start=-1,bad=0,good=0,sum=0,last=0;
     for(let t=6;t<T-6;t++){
      let z=0;for(let j=-2;j<=2;j++)z=Math.max(z,at(p+j,t));
      if(z>=5){if(start<0){start=t;good=0;sum=0}last=t;bad=0;good++;sum+=Math.min(48,z)}else if(start>=0)bad++;
      if(start>=0&&(bad>Math.max(6,Math.round(T*.012))||t===T-7)){
       const len=last-start+1;if(len>=minRun&&len<T*(roi?.96:.83)&&good/len>.74)found.push({p,start,end:last,len,score:sum/len});
       start=-1;bad=0;
      }
     }
    }
    found.sort((a,b)=>b.score*Math.sqrt(b.len)-a.score*Math.sqrt(a.len));const take=[];
    for(const a of found){if(take.some(b=>Math.abs(a.p-b.p)<7&&Math.min(a.end,b.end)-Math.max(a.start,b.start)>.65*Math.min(a.len,b.len)))continue;take.push(a);if(take.length>=65)break}
    return take;
   }
   const vert=runs(true),hor=runs(false),proposals=[];
   const sideFit=(vertical,fixed,lo,hi,inward)=>{
    const E=vertical?Xedge:Yedge,M=vertical?W:H,T=vertical?H:W,at=(p,t)=>vertical?E[t*W+p]:E[p*W+t];
    let a=0,b=0,aa=0,ab=0,n=0,good=0,sum=0,all=0,observed=[];
    const pad=(hi-lo)*.13;
    for(let t=Math.ceil(lo+pad);t<hi-pad;t+=2){
     if(t<7||t>=T-7)continue;all++;let best=0,p0=fixed,peaks=[];
     const narrow=p=>{const x=vertical?p:t,y=vertical?t:p;
      const u=vertical?[x-2,y-2,x,y+3]:[x-2,y-2,x+3,y],v=vertical?[x,y-2,x+2,y+3]:[x-2,y,x+3,y+2];
      return Math.hypot(mean(A,...v)-mean(A,...u),1.2*(mean(B,...v)-mean(B,...u)),.7*(mean(C,...v)-mean(C,...u)));
     };
     for(let p=Math.max(6,Math.round(fixed)-6);p<=Math.min(M-7,Math.round(fixed)+6);p++){let z=narrow(p);if(z>best){best=z;p0=p}if(z>=narrow(p-1)&&z>=narrow(p+1))peaks.push({p,z})}
     if(best<4)continue;
     // A cast shadow has a second exterior edge. Prefer the first strong
     // local transition encountered when moving from the paper outwards.
     const inner=peaks.filter(q=>q.z>=Math.max(4,best*.72)&&Math.abs(q.p-p0)<=4).sort((a,b)=>inward*(b.p-a.p))[0];if(inner)p0=inner.p;
     good++;sum+=Math.min(45,at(p0,t));
     let z0=narrow(p0),zm=narrow(p0-1),zp=narrow(p0+1),den=zm-2*z0+zp,q=p0+(den<-.01?Math.max(-.5,Math.min(.5,.5*(zm-zp)/den)):0);
     n++;a+=t;b+=q;aa+=t*t;ab+=t*q;observed.push({t,q});
    }
    if(n<8||good/Math.max(1,all)<.76)return null;
    const fit=(points)=>{let a=0,b=0,aa=0,ab=0,n=points.length;for(const {t,q} of points){a+=t;b+=q;aa+=t*t;ab+=t*q}const d=n*aa-a*a,slope=d?(n*ab-a*b)/d:0;return{slope,intercept:(b-slope*a)/n}};
    let bestFit=fit(observed);
    const errors=observed.map(v=>Math.abs(v.q-bestFit.intercept-bestFit.slope*v.t)).sort((a,b)=>a-b),tol=Math.max(1.1,errors[errors.length>>1]*2.2),inliers=observed.filter(v=>Math.abs(v.q-bestFit.intercept-bestFit.slope*v.t)<=tol);
    if(inliers.length>=Math.max(8,observed.length*.65))bestFit=fit(inliers);
    if(Math.abs(bestFit.slope)>.11)return null;
    return {...bestFit,support:good/all,strength:sum/n};
   };
   // Rectangularity and a material change (not just a fine graphite line)
   // must be independently supported by the inside/outside of every edge.
   const contrast=(a,b,center)=>{
    const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L,pad=Math.max(4,Math.min(9,L*.045)),sign=(center.x-(a.x+b.x)/2)*nx+(center.y-(a.y+b.y)/2)*ny>=0?1:-1;
    let samples=[],sum=[0,0,0];
    for(let t=.14;t<=.86;t+=.06){
     const x=a.x+t*dx,y=a.y+t*dy,i=Math.round(x+sign*nx*pad),j=Math.round(y+sign*ny*pad),o=Math.round(x-sign*nx*pad),p=Math.round(y-sign*ny*pad);
     if(Math.min(i,j,o,p)<2||Math.max(i,o)>=W-2||Math.max(j,p)>=H-2)continue;
     const dif=[mean(A,i-1,j-1,i+2,j+2)-mean(A,o-1,p-1,o+2,p+2),1.2*(mean(B,i-1,j-1,i+2,j+2)-mean(B,o-1,p-1,o+2,p+2)),.7*(mean(C,i-1,j-1,i+2,j+2)-mean(C,o-1,p-1,o+2,p+2))];
     samples.push(dif);for(let k=0;k<3;k++)sum[k]+=dif[k];
    }
    if(samples.length<8)return null;sum=sum.map(q=>q/samples.length);
    const m=Math.hypot(...sum);if(m<4.2)return null;
    const support=samples.filter(q=>(q[0]*sum[0]+q[1]*sum[1]+q[2]*sum[2])/m>3).length/samples.length;
    return support>=.65?{m,support}:null;
   };
   for(let i=0;i<vert.length;i++)for(let j=i+1;j<vert.length;j++){
    let a=vert[i],b=vert[j];if(a.p>b.p)[a,b]=[b,a];
    let width=b.p-a.p,y0=Math.max(a.start,b.start),y1=Math.min(a.end,b.end),height=y1-y0,lim=Math.max(12,width*.22);
    if(width<23||height<23||width/height<.62||width/height>1.60||Math.abs(a.start-b.start)>lim||Math.abs(a.end-b.end)>lim)continue;
    if(width*height<N*(roi?.010:.0006)||width*height>N*(roi?.78:.34))continue;
    const fits=q=>Math.abs(q.start-a.p)<lim&&Math.abs(q.end-b.p)<lim&&q.len>width*.76&&q.len<width*1.24;
    const top=hor.filter(q=>Math.abs(q.p-y0)<lim&&fits(q)).sort((a,b)=>b.score-a.score).slice(0,3),bottom=hor.filter(q=>Math.abs(q.p-y1)<lim&&fits(q)).sort((a,b)=>b.score-a.score).slice(0,3);
    for(const t of top)for(const d of bottom){let hh=d.p-t.p;if(hh<23||width/hh<.7||width/hh>1.43)continue;
     proposals.push({a,b,t,d,score:(a.score+b.score+t.score+d.score)*.25-Math.abs(width/hh-1)*7});
    }
   }
   proposals.sort((a,b)=>b.score-a.score);
   const accepted=[];
   for(const {a,b,t,d} of proposals.slice(0,90)){
    const l=sideFit(true,a.p,t.p,d.p,1),r=sideFit(true,b.p,t.p,d.p,-1),top=sideFit(false,t.p,a.p,b.p,1),bot=sideFit(false,d.p,a.p,b.p,-1);
    if(!l||!r||!top||!bot)continue;
    const meet=(v,h)=>{const x=(v.intercept+v.slope*h.intercept)/(1-v.slope*h.slope);return{x,y:h.intercept+h.slope*x}};
    const q=[meet(l,top),meet(r,top),meet(r,bot),meet(l,bot)],center={x:q.reduce((s,p)=>s+p.x,0)/4,y:q.reduce((s,p)=>s+p.y,0)/4};
    if(q.some(p=>p.x<5||p.y<5||p.x>=W-5||p.y>=H-5))continue;
    const sides=q.map((p,i)=>length(p,q[(i+1)%4])),ratio=(sides[0]+sides[2])/(sides[1]+sides[3]);
    if(ratio<.69||ratio>1.46||Math.max(...sides)/Math.min(...sides)>1.6)continue;
    const edges=q.map((p,i)=>contrast(p,q[(i+1)%4],center));
    if(edges.some(e=>!e)||edges.filter(e=>e.m>=7).length<3)continue;
    let score=.60+.18*Math.min(...edges.map(e=>e.support))+.12*Math.min(1,edges.reduce((s,e)=>s+e.m,0)/64)+.10*(1-Math.abs(1-ratio));
    if(accepted.some(v=>length(v.center,center)<Math.min(...sides)*.20))continue;
    accepted.push({center,p:q.map(p=>({x:p.x*w/W,y:p.y*h/H})),area:area(q)*w*h/(W*H),score});
    if(accepted.length>=8)break;
   }
   out.push(...accepted.map(({center,...v})=>v));
  }
 }
 return out.sort((a,b)=>b.score-a.score).slice(0,8);
}
// Fit four *material* edges at the native image resolution. The detected or
// manually marked corners only seed a bounded search; the full edge evidence
// determines the corners. No raster segmentation or silhouette is changed.
function digital53RefineReference(rgba,w,h,ref){
 if(ref.length!==4||w<16||h<16||w*h>4200000||rgba.length!==w*h*4)return null;
 const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),med=a=>{const q=a.slice().sort((a,b)=>a-b);return q.length%2?q[q.length>>1]:(q[q.length/2-1]+q[q.length/2])/2;};
 const sides=ref.map((p,i)=>D(p,ref[(i+1)%4])),S=Math.min(...sides);
 if(S<24)return null;
 const band=Math.max(4,Math.min(32,S*.055)),step=Math.max(.7,band/25),sample=(x,y)=>{
  x-=.5;y-=.5;
  if(x<0||y<0||x>=w-1||y>=h-1)return null;
  const X=Math.floor(x),Y=Math.floor(y),u=x-X,v=y-Y,i=(Y*w+X)*4,j=i+w*4;
  const c=[0,1,2].map(k=>(rgba[i+k]*(1-u)+rgba[i+4+k]*u)*(1-v)+(rgba[j+k]*(1-u)+rgba[j+4+k]*u)*v),l=(c[0]+c[1]+c[2])/3;
  return [l,180*(c[0]-c[2])/Math.max(50,l),180*(c[1]-c[2])/Math.max(50,l)];
 };
 const lines=[];
 for(let e=0;e<4;e++){
  const a=ref[e],b=ref[(e+1)%4],L=sides[e],ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,nx=-uy,ny=ux,rows=[];
  // Inward normal for clockwise image coordinates. Average independent
  // stations, avoiding rounded/damaged corners and limiting work per edge.
  for(let i=0;i<45;i++){
   const t=.12+.76*i/44,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
   const at=d=>{const r=[0,0,0];let n=0;for(const z of [-6,-3,0,3,6]){const a=sample(x+nx*d+ux*z,y+ny*d+uy*z);if(a){n++;for(let k=0;k<3;k++)r[k]+=a[k]}}return n>=3?r.map(q=>q/n):null},outer=at(-band-3),inner=at(band+3);
   if(!outer||!inner)continue;
   const diff=inner.map((v,k)=>v-outer[k]);const chroma=Math.hypot(diff[1],diff[2]);
   // Chroma discriminates a physical paper edge from the cast shadow.
   const wt=chroma>5?[.45,1.4,1.2]:[1,.8,.8],axis=diff.map((v,k)=>v*wt[k]),mag=Math.hypot(...axis);
   if(mag<4)continue;
   const prof=[];
   for(let d=-band;d<=band+1e-9;d+=step){
    const p=at(d-3.5),q=at(d+3.5),pn=at(d-1.2),qn=at(d+1.2);
    if(!p||!q||!pn||!qn)continue;
    const v=q.map((z,k)=>((z-p[k])*.55+(qn[k]-pn[k])*.45)*wt[k]),score=v.reduce((s,z,k)=>s+z*axis[k],0)/mag;
    prof.push({d,score});
   }
   const peaks=[];for(let k=1;k<prof.length-1;k++){
    const p=prof[k],m=prof[k-1].score,z=prof[k+1].score;
    if(p.score<2||p.score<m||p.score<z)continue;
    const den=m-2*p.score+z,d=p.d+(den<-.01?Math.max(-.5,Math.min(.5,.5*(m-z)/den))*step:0);
    peaks.push({d,score:p.score});
   }
   if(!peaks.length)continue;
   const best=Math.max(...peaks.map(p=>p.score));
   const candidates=peaks.filter(p=>p.score>=Math.max(2,best*.28)).sort((p,q)=>q.score-p.score).slice(0,10);
   if(candidates.length)rows.push({t,candidates,best});
  }
  if(rows.length<29)return null;
  // Robust slope + intercept in the edge's local coordinates. A few shadow
  // edges or pencil marks cannot move the full line.
  // Seek a coherent transition across the full edge, not the largest
  // local gradient at every station. This rejects compression stripes.
  let bestFit=null;
  const candidate=(q,c,m)=>{const pred=c+m*q.t;let hit=null,score=0;for(const p of q.candidates){const d=Math.abs(p.d-pred);if(d>3.5)continue;const v=(.55+.45*p.score/q.best)*(1-d/4.2);if(v>score){score=v;hit=p}}return {hit,score}};
  for(let m=-band*.9;m<=band*.9;m+=Math.max(1,band/20))for(let c=-band;c<=band;c+=Math.max(.8,band/35)){
   if(Math.abs(c+m)>band)continue;
   let score=0,n=0;for(const q of rows){const v=candidate(q,c,m);if(v.hit){n++;score+=v.score}}
   score-=.08*(Math.abs(c)+Math.abs(c+m))/band*rows.length;
   if(n>=27&&(!bestFit||score>bestFit.score))bestFit={c,m,score};
  }
  if(!bestFit)return null;let {c,m}=bestFit;
  const found=rows.map(q=>{const v=candidate(q,c,m);return v.hit?{t:q.t,d:v.hit.d}:null}).filter(Boolean);
  const err=found.map(q=>Math.abs(q.d-c-m*q.t)),tol=Math.max(1.25,Math.min(3.5,med(err)*2.8));
  const inliers=found.filter(q=>Math.abs(q.d-c-m*q.t)<=tol);
  if(inliers.length<Math.max(27,rows.length*.65)||inliers.at(-1).t-inliers[0].t<.58)return null;
  let st=0,sd=0,stt=0,std=0;for(const q of inliers){st+=q.t;sd+=q.d;stt+=q.t*q.t;std+=q.t*q.d}
  const n=inliers.length,den=n*stt-st*st;m=den?(n*std-st*sd)/den:m;c=(sd-m*st)/n;
  const residual=Math.sqrt(inliers.reduce((s,q)=>s+(q.d-c-m*q.t)**2,0)/n);
  if(Math.abs(c)>band||Math.abs(c+m)>band||residual>2.2)return null;
  const p={x:a.x+nx*c,y:a.y+ny*c},v={x:b.x-a.x+nx*m,y:b.y-a.y+ny*m};
  lines.push({p,v,residual,support:n/45});
 }
 const corners=lines.map((line,i)=>{
  const u=lines[(i+3)%4],v=line,det=u.v.x*v.v.y-u.v.y*v.v.x;
  if(Math.abs(det)<S*S*.3)return null;
  const t=((v.p.x-u.p.x)*v.v.y-(v.p.y-u.p.y)*v.v.x)/det;
  return {x:u.p.x+t*u.v.x,y:u.p.y+t*u.v.y};
 });
 if(corners.some((p,i)=>!p||D(p,ref[i])>band*1.7||p.x<0||p.y<0||p.x>=w||p.y>=h))return null;
 const err=Math.max(.5,...lines.map(q=>q.residual));
 return {p:corners,errorPx:err,support:Math.min(...lines.map(q=>q.support))};
}

// Near-parallel opposite sides can be produced by sub-pixel edge error.
// Use the least-squares affine fit ONLY if every corner moves by no more
// than the measured uncertainty. Genuine perspective is left projective.
function digital53StableCorners(ref,errorPx=1){
 const copy=ref.map(p=>({x:p.x,y:p.y}));
 if(copy.length!==4)return {p:copy,affine:false};
 const dx=copy[0].x+copy[2].x-copy[1].x-copy[3].x,dy=copy[0].y+copy[2].y-copy[1].y-copy[3].y;
 const S=Math.min(...copy.map((p,i)=>Math.hypot(p.x-copy[(i+1)%4].x,p.y-copy[(i+1)%4].y)));
 if(Math.hypot(dx,dy)/4>Math.min(Math.max(.5,errorPx),S*.007))return {p:copy,affine:false};
 return {p:copy.map((p,i)=>({x:p.x-(i%2?-1:1)*dx/4,y:p.y-(i%2?-1:1)*dy/4})),affine:true};
}
// Sensitivity estimate, not a measurement of physical accuracy. Perturb
// each observed corner by its pixel uncertainty; test only the sample at
// extrema (constant size, independent of the number of construction nodes).
function digital53CalibrationRisk(makeH,ref,w,h,outline,errorPx,outputFactor=1){
 if(outline.length<3||ref.length!==4)return 0;
 const points=[];
 for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
  let best=outline[0];for(const p of outline)if(x*p.x+y*p.y>x*best.x+y*best.y)best=p;
  if(!points.includes(best))points.push(best);
 }
 try{
  const stable=digital53StableCorners(ref,errorPx),H=makeH(stable.p,w,h),q=points.map(H);
  let worst=0;
  for(let i=0;i<4;i++)for(const axis of ['x','y'])for(const s of [-1,1]){
   let trial=ref.map(p=>({...p}));trial[i][axis]+=s*errorPx;
   // Assess unresolved projective sensitivity even for a nearly affine
   // photo. No optional measurement or alteration of the geometry.
   const mapped=points.map(makeH(trial,w,h));
   for(let a=0;a<q.length;a++)for(let b=a+1;b<q.length;b++){
    const d=Math.hypot(q[a].x-q[b].x,q[a].y-q[b].y),v=Math.hypot(mapped[a].x-mapped[b].x,mapped[a].y-mapped[b].y);
    worst=Math.max(worst,Math.abs(v-d));
   }
  }
  return worst*outputFactor;
 }catch{return Infinity}
}

// Transform offset from old zoom to new zoom around a screen-coordinate anchor.
// Works for both directions of the underlying world axes (photo and Cartesian view).
function digital40Zoom(offset,zoom,mult,anchor,center,min=.6,max=24){
 const next=Math.max(min,Math.min(max,zoom*mult)),ratio=next/zoom;
 return {zoom:next,offset:{x:anchor.x-center.x-(anchor.x-center.x-offset.x)*ratio,y:anchor.y-center.y-(anchor.y-center.y-offset.y)*ratio}};
}

// Photo vectorization, entirely local. Work is bounded by pixel and path limits.
// Outputs image-space geometry; calibration is applied later to every point.
// Independent raster scales can follow different sides of a broken ink
// stroke. Retry only when several near-tangent internal fragments are
// swallowed by a candidate boundary. Recover the supported local arc,
// never replace the entire piece with a coarser resampling.
function digital52RecoverGeometry(primary,alternative,reference){
 const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),dot=(a,b)=>a.x*b.x+a.y*b.y,cr=(a,b)=>a.x*b.y-a.y*b.x,unit=a=>{const d=Math.hypot(a.x,a.y)||1;return{x:a.x/d,y:a.y/d}},clamp=x=>Math.max(0,Math.min(1,x));
 const ref=reference.reduce((s,a,i)=>s+D(a,reference[(i+1)%reference.length]),0)/reference.length;
 const tol=Math.max(2,ref*.019),maxMove=ref*.078,minLength=ref*.10;
 const len=p=>p.reduce((s,a,i)=>i?s+D(a,p[i-1]):0,0),area=p=>p.reduce((s,a,i)=>s+cr(a,p[(i+1)%p.length]),0)/2;
 const nearest=(q,p,closed=false)=>{let best={d:Infinity};for(let i=0;i<p.length-(closed?0:1);i++){const a=p[i],b=p[(i+1)%p.length],u=sub(b,a),t=clamp(dot(sub(q,a),u)/(dot(u,u)||1)),v={x:a.x+t*u.x,y:a.y+t*u.y},d=D(q,v);if(d<best.d)best={d,p:v,i,t,u:unit(u)}}return best};
 const inside=(q,p)=>{let b=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],v=p[j];if((a.y>q.y)!==(v.y>q.y)&&q.x<(v.x-a.x)*(q.y-a.y)/(v.y-a.y)+a.x)b=!b}return b};
 const sample=(p,step=tol)=>{let out=[];for(let i=1;i<p.length;i++){let a=p[i-1],b=p[i],n=Math.max(1,Math.ceil(D(a,b)/step));for(let j=0;j<n;j++)out.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n})}return out.concat(p.at(-1))};
 if(primary?.reason!=='ok'||primary.kind!=='drawn'||primary.outline?.length<4||primary.outline.length>400||primary.paths.length>90)return alternative?primary:false;
 const o=primary.outline,paths=primary.paths,ends=[];
 for(let i=0;i<paths.length;i++){const v=paths[i];if(v.closed||v.p.length<2||len(v.p)<minLength)continue;
  for(const head of [true,false]){const q=head?v.p:v.p.slice().reverse(),a=q[0],b=q.find(p=>D(a,p)>=ref*.035)||q.at(-1),u=unit(sub(b,a)),hit=nearest(a,o,true);if(hit.d<tol*.38&&Math.abs(dot(u,hit.u))>.86)ends.push({i,a,u})}
 }
 let pairs=[];for(let i=0;i<ends.length;i++)for(let j=i+1;j<ends.length;j++){const a=ends[i],b=ends[j],d=D(a.a,b.a),u=unit(sub(b.a,a.a));if(a.i===b.i||d<ref*.035||d>ref*.74||Math.min(-dot(a.u,u),dot(b.u,u),-dot(a.u,b.u))<.89)continue;pairs.push([a.i,b.i])}
 if(!alternative)return pairs.length>0;
 if(!pairs.length||alternative.reason!=='ok'||alternative.kind!=='drawn'||alternative.outline?.length<4||alternative.outline.length>400||alternative.paths.length>100)return primary;
 let alt=alternative.outline;
 if(area(o)*area(alt)<0)alt=alt.slice().reverse();
 if(Math.abs(area(alt)/area(o)-1)>.055||o.some(q=>nearest(q,alt,true).d>maxMove*1.5)||alt.some(q=>nearest(q,o,true).d>maxMove*1.5))return primary;
 const options=[],sampled=paths.map((p,i)=>({p,i,L:p.p.length>=2?len(p.p):0,samples:p.p.length>=2?sample(p.p):[]}));
 for(const v of alternative.paths){
  if(v.closed||v.p.length<2||len(v.p)<ref*.45)continue;
  const matched=sampled.filter(z=>!z.p.closed&&z.L>=minLength&&z.samples.filter(q=>nearest(q,v.p).d<=tol).length/z.samples.length>=.82);
  const ids=new Set(matched.map(z=>z.i));if(!pairs.some(([i,j])=>ids.has(i)&&ids.has(j)))continue;
  if(len(v.p)-Math.max(...matched.map(z=>z.L))<ref*.10)continue;
  // The secondary contour must independently enclose the recovered line.
  if(sample(v.p).some(q=>!inside(q,alt)&&nearest(q,alt,true).d>tol*.35))continue;
  options.push({v,matched,ids,L:matched.reduce((s,z)=>s+z.L,0)});
 }
 options.sort((a,b)=>b.L-a.L);
 for(const {v,matched,ids} of options){
  const bad=o.map((q,i)=>({q,i,d:nearest(q,alt,true).d})).filter(z=>z.d>tol*.55&&inside(z.q,alt)&&nearest(z.q,v.p).d<tol*.85).map(z=>z.i);
  if(!bad.length)continue;
  // Find the shortest cyclic run containing the suspect boundary points,
  // then extend to stable common anchors outside the damaged portion.
  const N=o.length;let cut=0,gap=-1;
  for(let i=0;i<bad.length;i++){const d=(bad[(i+1)%bad.length]-bad[i]+N)%N||N;if(d>gap){gap=d;cut=i}}
  let a=bad[(cut+1)%bad.length],b=bad[cut];for(let k=0;k<N/3;k++){a=(a+N-1)%N;if(nearest(o[a],alt,true).d<tol*.48)break}
  for(let k=0;k<N/3;k++){b=(b+1)%N;if(nearest(o[b],alt,true).d<tol*.48)break}
  const count=(b-a+N)%N;if(count<2||count>N*.55)continue;
  const A=nearest(o[a],alt,true),B=nearest(o[b],alt,true);if(Math.max(A.d,B.d)>tol)continue;
  const old=[o[a]];for(let k=1;k<=count;k++)old.push(o[(a+k)%N]);
  const arc=[o[a],A.p];let k=(A.i+1)%alt.length,guard=0;
  // When both projections are on the same edge, retain their order.
  if(A.i!==B.i||A.t>B.t){while(k!==(B.i+1)%alt.length&&guard++<alt.length){arc.push(alt[k]);k=(k+1)%alt.length}}
  arc.push(B.p,o[b]);
  const replaced=arc.filter((q,i,p)=>!i||D(q,p[i-1])>.04),L=len(old);
  if(len(replaced)<L*.72||len(replaced)>L*1.38||replaced.some(q=>nearest(q,old).d>maxMove))continue;
  const outline=replaced.concat(Array.from({length:N-count-1},(_,i)=>o[(b+1+i)%N]));
  if(outline.length>550||area(outline)/area(o)<.997||area(outline)/area(o)>1.05)continue;
  // Refuse changed topology / a self-crossing contour.
  let crosses=false;for(let i=0;i<outline.length&&!crosses;i++){const a=outline[i],b=outline[(i+1)%outline.length],u=sub(b,a);
   for(let j=i+2;j<outline.length;j++){if(!i&&j===outline.length-1)continue;const c=outline[j],d=outline[(j+1)%outline.length],w=sub(d,c),den=cr(u,w);if(Math.abs(den)<1e-9)continue;const q=sub(c,a),t=cr(q,w)/den,f=cr(q,u)/den;if(t>1e-7&&t<1-1e-7&&f>1e-7&&f<1-1e-7){crosses=true;break}}
  }if(crosses)continue;
  const recovered=v.p.slice(),oldEnds=matched.flatMap(z=>[z.p.p[0],z.p.p.at(-1)]);
  for(const j of [0,recovered.length-1]){const q=recovered[j],close=oldEnds.reduce((a,b)=>D(q,b)<D(q,a)?b:a,oldEnds[0]);if(D(close,q)<tol*1.6&&(inside(close,outline)||nearest(close,outline,true).d<.05))recovered[j]=close}
  if(sample(recovered,tol*.6).some(q=>!inside(q,outline)&&nearest(q,outline,true).d>.12))continue;
  // Preserve all unaffected traces. If a guide met the old replaced
  // border, extend it along its own direction to the new border.
  const result=[];for(let i=0;i<paths.length;i++){
   if(ids.has(i))continue;const item=paths[i],p=item.p.slice();
   if(!item.closed&&p.length>=2)for(const k of [0,p.length-1]){
    const q=p[k],oldHit=nearest(q,o,true),hit=nearest(q,outline,true);if(oldHit.d>tol*.25||hit.d<.001||hit.d>maxMove)continue;
    const u=unit(sub(q,p[k===0?1:k-1]));if(Math.abs(dot(u,oldHit.u))>.8)continue;let best=null;
    for(let j=0;j<outline.length;j++){const a=outline[j],b=outline[(j+1)%outline.length],w=sub(b,a),den=cr(u,w);if(Math.abs(den)<1e-9)continue;const r=sub(a,q),t=cr(r,w)/den,f=cr(r,u)/den;if(t< -tol*.3||t>maxMove||f<0||f>1)continue;if(!best||Math.abs(t)<Math.abs(best.t))best={t,p:{x:q.x+u.x*t,y:q.y+u.y*t}}}
    if(best)p[k]=best.p;
   }
   if(p.some(q=>!inside(q,outline)&&nearest(q,outline,true).d>.12)){crosses=true;break}result.push({...item,p});
  }
  if(crosses)continue;result.splice(Math.min(...ids),0,{...v,p:recovered});
  return {...primary,outline,paths:result,localRecovery52:true};
 }
 return primary;
}

function digital41Vectorize(rgba,w,h,reference,sensitivity=55,preferred='auto'){
 const n=w*h;if(!Number.isInteger(w)||!Number.isInteger(h)||w<32||h<32||n>3300000||rgba.length!==n*4||reference.length!==4)return {reason:'invalid'};
 const inside=(p,x,y)=>{let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)yes=!yes}return yes};
 const blocked=new Uint8Array(n);let rx0=Math.max(0,Math.floor(Math.min(...reference.map(p=>p.x)))-4),rx1=Math.min(w-1,Math.ceil(Math.max(...reference.map(p=>p.x)))+4),ry0=Math.max(0,Math.floor(Math.min(...reference.map(p=>p.y)))-4),ry1=Math.min(h-1,Math.ceil(Math.max(...reference.map(p=>p.y)))+4);
 // Mask the solid reference card with a small safety margin; never trace it.
 for(let y=ry0;y<=ry1;y++)for(let x=rx0;x<=rx1;x++)if(inside(reference,x+.5,y+.5)||reference.some((a,i)=>{const b=reference[(i+1)%4],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));return (x-a.x-dx*t)**2+(y-a.y-dy*t)**2<16}))blocked[y*w+x]=1;
 const radius=Math.max(7,Math.min(19,Math.round(Math.max(w,h)/90))),threshold=29-Number(sensitivity)*.23;
 // Every morphology call fully overwrites its private horizontal scratch.
 // Reuse that buffer across separable passes to avoid full-photo allocations.
 let morphScratch;
 function morph(a,r,dil){const tmp=morphScratch||(morphScratch=new Uint8Array(n)),out=new Uint8Array(n),k=2*r+1;for(let y=0;y<h;y++){let sum=0;for(let x=-r;x<w+r;x++){const add=x+r,del=x-r-1;if(add>=0&&add<w)sum+=a[y*w+add];if(del>=0&&del<w)sum-=a[y*w+del];if(x>=0&&x<w)tmp[y*w+x]=dil?+(sum>0):+(sum===k)}}for(let x=0;x<w;x++){let sum=0;for(let y=-r;y<h+r;y++){const add=y+r,del=y-r-1;if(add>=0&&add<h)sum+=tmp[add*w+x];if(del>=0&&del<h)sum-=tmp[del*w+x];if(y>=0&&y<h)out[y*w+x]=dil?+(sum>0):+(sum===k)}}return out}
 const close=(a,r)=>morph(morph(a,r,true),r,false),open=(a,r)=>morph(morph(a,r,false),r,true);

 // Directional, two-sided pencil response. A cast shadow/lighting ramp is
 // a one-sided change; a real dark stroke is darker than both flanks.
 const queue=new Int32Array(n),luma=new Uint8Array(n),ridge=new Uint8Array(n),pencil=new Uint8Array(n);
 for(let i=0;i<n;i++){let j=i*4;luma[i]=Math.round((77*rgba[j]+150*rgba[j+1]+29*rgba[j+2])/256)}
 const faint=Math.max(2.5,6.2-Number(sensitivity)*.058),strong=Math.max(5.5,11-Number(sensitivity)*.065);
 const normals=[1,w,w+1,w-1],tangents=[w,1,w-1,w+1],margin=7,faint4=faint*4;
 for(let y=margin;y<h-margin;y++)for(let x=margin;x<w-margin;x++){const i=y*w+x;if(blocked[i])continue;
  // A little smoothing across three adjacent samples rejects JPEG speckles.
  // Two-sided contrast on horizontal, vertical and both diagonal normals.
  // Values are quarter-intensities: use the equivalent integer sum,
  // avoiding three divisions and repeated orientation setup per sample.
  let response4=0;
  for(let d=0;d<4;d++){const normal=normals[d],tangent=tangents[d],center4=2*luma[i]+luma[i-tangent]+luma[i+tangent];
   for(let k=2;k<=6;k+=2){const a=i-k*normal,b=i+k*normal;if(blocked[a]||blocked[b])continue;const lo4=2*luma[a]+luma[a-tangent]+luma[a+tangent],hi4=2*luma[b]+luma[b-tangent]+luma[b+tangent];response4=Math.max(response4,Math.min(lo4-center4,hi4-center4))}
  }
  if(response4>=faint4){ridge[i]=Math.min(255,response4*2);pencil[i]=1}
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
// Fit the drawn edge to coherent pencil evidence, never to the raster cell boundary.
// Shortcut a local detour only when its replacement follows a real stroke.
// A true notch / step has no such stroke through its interior and remains.
function repairDrawnOutline(initial){
 const tol=Math.max(1.8,Math.min(5.1,refPixels*.015)),maxArc=Math.max(36,Math.min(285,refPixels*.97));
 const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),segdist=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)};
 const sample=(x,y)=>{x=Math.round(x);y=Math.round(y);return x>=0&&y>=0&&x<w&&y<h?luma[y*w+x]:255};
 function support(a,b,search=3){
  const len=D(a,b),nx=(b.y-a.y)/(len||1),ny=(a.x-b.x)/(len||1);let good=0,sum=0,N=0,dist=0,longest=0,gap=0;
  for(let t=4;t<len-3;t+=3){const x=a.x+(b.x-a.x)*t/len,y=a.y+(b.y-a.y)*t/len;let best=0,offset=0;
   for(let j=-search;j<=search;j++){let X=x+j*nx,Y=y+j*ny,c=sample(X,Y),s=0;for(const k of [2,4,6])s=Math.max(s,Math.min(sample(X-k*nx,Y-k*ny)-c,sample(X+k*nx,Y+k*ny)-c));s-=Math.abs(j)*.24;if(s>best){best=s;offset=j}}
   if(best>=Math.max(2.3,faint*.8)){good++;gap=0;dist+=Math.abs(offset)}else{gap++;longest=Math.max(longest,gap)}sum+=Math.min(16,best);N++;
  }
  return {ratio:good/Math.max(1,N),strength:sum/Math.max(1,N),gap:longest*3,offset:dist/Math.max(1,good)};
 }
 let p=simplifyClosed(initial,Math.max(1.5,tol*.54));
 for(let pass=0;pass<8;pass++){
  let best=null,N=p.length;if(N<5)break;
  for(let i=0;i<N;i++){let arc=0,a=p[i],section=[a];
   for(let k=1;k<Math.min(N-2,24);k++){let prev=p[(i+k-1)%N],b=p[(i+k)%N];arc+=D(prev,b);section.push(b);if(arc>maxArc)break;if(k<2)continue;
    let len=D(a,b);if(len<9||arc-len<3.2||arc/len<1.035)continue;
    let dev=0;for(let t=1;t<k;t++)dev=Math.max(dev,segdist(section[t],a,b));
    if(dev<tol*.75||dev>Math.min(44,refPixels*.16))continue;
    let ev=support(a,b,Math.max(2,Math.min(5,Math.round(tol))));
    if(ev.ratio<.74||ev.gap>Math.max(13,len*.24)||ev.strength<Math.max(3.6,faint*1.05))continue;
    const score=(arc-len)*(ev.ratio-.45)-ev.offset*.3;
    if(score>(best?.score||0))best={i,k,score,via:[]};
   }
  }
  if(!best)break;
  const {i,k}=best;p=p.slice(i).concat(p.slice(0,i));p=[p[0],...p.slice(k)];
 }
 // Fit the intersection of two long adjacent strokes where raster stair
 // steps displaced their common corner. Require evidence on both legs.
 for(let pass=0;pass<5;pass++){
  let best=null,N=p.length;
  for(let i=0;i<N;i++){
   let a=p[i],prev=p[(i-1+N)%N],u={x:a.x-prev.x,y:a.y-prev.y},U=Math.hypot(u.x,u.y);if(U<Math.max(19,refPixels*.07))continue;u.x/=U;u.y/=U;
   let arc=0;
   for(let k=1;k<Math.min(12,N-3);k++){
    const b=p[(i+k)%N],before=p[(i+k-1)%N],next=p[(i+k+1)%N],v={x:next.x-b.x,y:next.y-b.y},V=Math.hypot(v.x,v.y);arc+=D(before,b);if(arc>maxArc)break;if(V<Math.max(16,refPixels*.05))continue;v.x/=V;v.y/=V;
    const cr=u.x*v.y-u.y*v.x;if(Math.abs(cr)<.48)continue;
    const dx=b.x-a.x,dy=b.y-a.y,t=(dx*v.y-dy*v.x)/cr,s=(dx*u.y-dy*u.x)/cr,corner={x:a.x+t*u.x,y:a.y+t*u.y};
    if(t<-tol||s<-tol||t>Math.min(40,refPixels*.14)||s>Math.min(40,refPixels*.14)||D(a,corner)+D(corner,b)>arc+tol)continue;
    if(k===1&&D(a,corner)<tol&&D(b,corner)<tol)continue;
    const e=support(prev,corner,3),f=support(corner,next,3);if(e.ratio<.8||f.ratio<.8||e.gap>18||f.gap>18)continue;
    const skip=arc-D(a,corner)-D(corner,b);if(skip<2&&k<2)continue;
    const score=(k+Math.max(0,skip))*Math.min(e.ratio,f.ratio);
    if(score>(best?.score||0))best={i,k,corner,score,removeA:t>=-tol&&k>=1,removeB:s>=-tol&&k>=1};
   }
  }
  if(!best)break;let {i,k,corner}=best;p=p.slice(i).concat(p.slice(0,i));p=[corner,...p.slice(k+1)];
 }

 // Locate the actual vertex of two strokes, even when the filled-cell
 // boundary rounds the intersection off. Search only around existing clear
 // corners, maximize evidence on BOTH legs and bound physical displacement.
 if(p.length>=12){
 const move=Math.max(3,Math.min(27,refPixels*.082));
 for(let i=0;i<p.length;i++){
  const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length],A=D(a,b),B=D(c,b);
  if(Math.min(A,B)<Math.max(15,refPixels*.05))continue;
  const ux=(b.x-a.x)/A,uy=(b.y-a.y)/A,vx=(c.x-b.x)/B,vy=(c.y-b.y)/B;
  if(ux*vx+uy*vy>.90)continue;
  // Do not turn a rounded apex into a pointed vertex: an abrupt turn
  // must already exist in the evidence-backed input in this neighborhood.
  let sharp=false;
  for(let j=0;j<initial.length;j++){const q=initial[j];if(D(q,b)>move*1.45)continue;const a=initial[(j+initial.length-1)%initial.length],c=initial[(j+1)%initial.length],U=D(a,q),V=D(q,c);if(U>4&&V>4&&((q.x-a.x)*(c.x-q.x)+(q.y-a.y)*(c.y-q.y))/(U*V)<.79){sharp=true;break}}
  if(!sharp)continue;
  function merit(q){
   const l=D(a,q),r=D(q,c);if(l<A*.50||r<B*.50||Math.abs(l+r-A-B)>move*.9)return -Infinity;
   const k=Math.min(1,Math.max(50,refPixels*.25)/l),m=Math.min(1,Math.max(50,refPixels*.25)/r),a0={x:q.x+(a.x-q.x)*k,y:q.y+(a.y-q.y)*k},c0={x:q.x+(c.x-q.x)*m,y:q.y+(c.y-q.y)*m};
   const e=support(a0,q,2),f=support(q,c0,2);if(e.ratio<.62||f.ratio<.62)return -Infinity;
   return Math.min(e.ratio,f.ratio)*13+(e.ratio+f.ratio)*4+(e.strength+f.strength)*.16-(e.offset+f.offset)*1.05-D(b,q)*.025;
  }
  let original=merit(b),best=original,q=b;
  for(let dx=-move;dx<=move;dx+=5)for(let dy=-move;dy<=move;dy+=5){if(Math.hypot(dx,dy)>move)continue;let v={x:b.x+dx,y:b.y+dy},score=merit(v);if(score>best){q=v;best=score}}
  let q0=q;
  for(let dx=-3;dx<=3;dx++)for(let dy=-3;dy<=3;dy++){let v={x:q0.x+dx,y:q0.y+dy};if(D(b,v)>move)continue;let score=merit(v);if(score>best){q=v;best=score}}
  if(D(b,q)>.8&&best>original+.75&&Number.isFinite(best))p[i]=q;
 }
 // Small zigzags between long continuous segments are scan artifacts.
 // Real corners/notches (larger turns) are kept and retain editable nodes.
 for(let pass=0;pass<2;pass++)for(let i=p.length-1;i>=0;i--){if(p.length<5)break;
  const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length],A=D(a,b),B=D(b,c);
  if(Math.min(A,B)>Math.max(9,refPixels*.072)||Math.max(A,B)<Math.max(25,refPixels*.12))continue;
  if(((b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y))/(A*B||1)>.97&&segdist(b,a,c)<Math.max(2.2,Math.min(4.5,refPixels*.014)))p.splice(i,1);
 }
 }
 return simplifyClosed(p,Math.max(1.4,tol*.58));
}

function repairWithTracks(initial,tracks){
 let p=initial.slice();const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),maxD=Math.max(5,Math.min(18,refPixels*.06));
 for(let pass=0;pass<6;pass++){
  const N=p.length,at=[0];for(let i=0;i<N;i++)at.push(at[i]+D(p[i],p[(i+1)%N]));const P=at.at(-1);let best=null;
  function project(q){let best={d:Infinity};for(let i=0;i<N;i++){let a=p[i],b=p[(i+1)%N],dx=b.x-a.x,dy=b.y-a.y,L=dx*dx+dy*dy,t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(L||1))),x=a.x+t*dx,y=a.y+t*dy,d=Math.hypot(q.x-x,q.y-y);if(d<best.d)best={d,s:at[i]+Math.sqrt(L)*t,i,t,xy:{x,y}}}return best}
  for(const track of tracks){
   if(track.nearEdge<.50||track.support<Math.max(4.5,faint*1.1))continue;
   for(const reverse of [false,true]){
    const q=reverse?[...track.p].reverse():track.p,seq=[];
    for(let i=1;i<q.length;i++){const a=q[i-1],b=q[i],L=D(a,b),n=Math.max(1,Math.ceil(L/5));for(let j=0;j<n;j++)seq.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n})}seq.push(q.at(-1));if(seq.length<7)continue;
    const map=seq.map(project),lens=[0];for(let i=1;i<seq.length;i++)lens.push(lens[i-1]+D(seq[i-1],seq[i]));
    for(let i=0;i<seq.length-5;i++){
     const a=map[i];if(a.d>6)continue;let far=0;
     for(let j=i+1;j<seq.length;j++){const b=map[j];if(b.d>maxD)far++;if(far>3&&far/(j-i)>.16)break;if(j-i<5||b.d>6)continue;
      const L=lens[j]-lens[i],arc=(b.s-a.s+P)%P;if(L<30||arc>Math.min(P*.38,refPixels*1.8)||arc<L*1.095+5||arc>L*3.5)continue;
      // A track crossing the interior is not an exterior replacement.
      let valid=0,back=0,last=0;
      for(let z=i;z<=j;z++){let u=(map[z].s-a.s+P)%P;if(u>P-12)u-=P;if(map[z].d<=maxD&&u>=-12&&u<=arc+12)valid++;if(u<last-20)back++;last=u}
      if(valid/(j-i+1)<.86||back>3)continue;const score=arc-L-a.d-b.d-4*far;
      if(score>(best?.score||0))best={a,b,seq:seq.slice(i,j+1),score};
     }
    }
   }
  }
  if(!best)break;
  let {a,b,seq}=best,out=[a.xy,...seq,b.xy];let k=(b.i+1)%N;while(k!==((a.i+1)%N)){out.push(p[k]);k=(k+1)%N}
  p=simplifyClosed(out.filter((q,i,all)=>!i||D(q,all[i-1])>.4),Math.max(1.2,Math.min(2.4,fitTol*.8)));
 }
 return p;
}

 const tracks=kind==='drawn'&&outline.length<=260?recoverTracks():[];
 if(kind==='drawn'&&outline.length<=260){const corrected=repairDrawnOutline(repairWithTracks(outline,tracks));if(corrected.length>=3&&corrected.length<=260&&polyArea(corrected)/polyArea(outline)>.91&&polyArea(corrected)/polyArea(outline)<1.09)outline=fairSamples(corrected)}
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
// Independent directional ridge tracks: only within the selected pattern's padded bounding box.
// Row and column passes both follow image evidence; no garment-specific axes or coordinates.
function recoverTracks(){
 const pad=Math.max(15, Math.min(28, refPixels*.1)), x0=Math.max(8,chosen.x0-pad|0),x1=Math.min(w-9,chosen.X+pad|0),y0=Math.max(8,chosen.y0-pad|0),y1=Math.min(h-9,chosen.Y+pad|0);
 const maxSpan=Math.max(x1-x0,y1-y0),minLength=Math.max(32, Math.min(72,refPixels*.23)),step=3, maxMiss=3;
 const edge=(x,y)=>{let m=Infinity; for(let j=0;j<outline.length;j++){const a=outline[j],b=outline[(j+1)%outline.length],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));m=Math.min(m,(x-a.x-dx*t)**2+(y-a.y-dy*t)**2)}return Math.sqrt(m)};
 let result=[];
 for(const swap of [false,true]){
  const start=swap?x0:y0,end=swap?x1:y1,lo=swap?y0:x0,hi=swap?y1:x1,normal=swap?w:1,tan=swap?1:w,iAt=(a,b)=>swap?b*w+a:a*w+b;
  let active=[],finished=[];const scores=new Float32Array(hi-lo+1),n2=2*normal,n4=4*normal,n6=6*normal;
  const avg4=j=>2*luma[j]+luma[j-tan]+luma[j+tan];
  for(let a=start;a<=end;a+=step){
   // Every entry is overwritten; reuse the scanline buffer and work in
   // exact quarter-intensity units until the final score.
   for(let b=lo;b<=hi;b++){
    let i=iAt(a,b);if(blocked[i]){scores[b-lo]=0;continue}
    const c=avg4(i),s=Math.max(0,Math.min(avg4(i-n2),avg4(i+n2))-c,Math.min(avg4(i-n4),avg4(i+n4))-c,Math.min(avg4(i-n6),avg4(i+n6))-c);
    scores[b-lo]=s*.25;
   }
   let peaks=[];
   for(let b=lo+1;b<hi;b++){
    const k=b-lo,s=scores[k];if(s<Math.max(2.1,faint*.64)||s<scores[k-1]||s<=scores[k+1])continue;
    // Plateau / subpixel peak, favor a local maximum instead of a thick ink boundary.
    const l=scores[k-1],r=scores[k+1],den=l-2*s+r,q=den<-.01?Math.max(-.5,Math.min(.5,.5*(l-r)/den)):0;peaks.push({b:b+q,s});
   }
   let choices=[];
   for(let t=0;t<active.length;t++){
    const z=active[t],prev=z.p.at(-1),dt=a-prev.a,predict=prev.b+z.vel*dt,limit=Math.min(15,(z.p.length<3?6:3.8)+dt*.56);
    let l=0,r=peaks.length;while(l<r){let m=(l+r)>>1;if(peaks[m].b<predict-limit)l=m+1;else r=m}for(let j=l;j<peaks.length&&peaks[j].b<=predict+limit;j++){const q=peaks[j],d=Math.abs(predict-q.b);if(d>limit||Math.abs(q.b-prev.b)>dt*1.8+2)continue;choices.push({t,j,cost:d+.4*Math.abs((q.b-prev.b)/dt-z.vel)*step-.13*Math.min(12,q.s)+.24*z.miss-Math.min(2,z.p.length/22)})}
   }
   choices.sort((a,b)=>a.cost-b.cost);
   let used=new Set(),usedT=new Set();
   for(const v of choices){if(used.has(v.j)||usedT.has(v.t))continue;let z=active[v.t],q=peaks[v.j],last=z.p.at(-1),v1=(q.b-last.b)/(a-last.a);z.vel=z.p.length<3?v1:z.vel*.65+v1*.35;z.p.push({a,b:q.b,s:q.s});z.miss=0;used.add(v.j);usedT.add(v.t)}
   const keep=[];for(let j=0;j<active.length;j++){let z=active[j];if(!usedT.has(j))z.miss++;if(z.miss>maxMiss)finished.push(z);else keep.push(z)}active=keep;
   for(let j=0;j<peaks.length;j++)if(!used.has(j)&&peaks[j].s>=faint*.9){let q=peaks[j];active.push({p:[{a,b:q.b,s:q.s}],vel:0,miss:0})}
  }
  finished.push(...active);
  for(const z of finished){
   const P=z.p,L=P.at(-1).a-P[0].a;if(L<minLength||P.length*step/L<.64)continue;
   // Reject erratic hops and short lettering. Preserve gently bending tracks.
   const pts=P.map(q=>swap?{x:q.a,y:q.b+.5}:{x:q.b+.5,y:q.a});
   const support=P.reduce((s,q)=>s+Math.min(q.s,15),0)/P.length;
   if(support<Math.max(3.1,faint*.92))continue;
   let jitter=0;for(let j=2;j<P.length;j++){const a=P[j-2],b=P[j-1],c=P[j];jitter+=Math.abs((c.b-b.b)/(c.a-b.a)-(b.b-a.b)/(b.a-a.a))}jitter/=Math.max(1,P.length-2);
   if(jitter>.85)continue;
   const p=simplify(smooth(pts,false,3),Math.max(1.1,fitTol*.6));
   let side=0,insideCount=0,nearEdge=0;for(let j=0;j<pts.length;j+=Math.max(1,Math.floor(pts.length/24))){const q=pts[j];side++;let d=edge(q.x,q.y);if(inside(outline,q.x,q.y))insideCount++;if(d<5)nearEdge++;}
   if(insideCount/side<.55&&nearEdge/side<.4)continue;
   result.push({p,closed:false,curved:p.length>2,support,insideCount:insideCount/side,nearEdge:nearEdge/side,length:L,jitter});
  }
 }
 return result.sort((a,b)=>b.length-a.length).slice(0,60);
}

// Geometry regularization for drawn paper. Joins are always validated
// against the original raster (including faint graphite), not a sleeve template.
function cleanDrawnPaths(input, tracks){
 const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),dot=(a,b)=>a.x*b.x+a.y*b.y,unit=v=>{let l=Math.hypot(v.x,v.y)||1;return{x:v.x/l,y:v.y/l}};
 const length=p=>p.reduce((s,q,i)=>s+(i?D(q,p[i-1]):0),0);
 const distance=(q,a,b)=>{const u=sub(b,a),v=sub(q,a),t=clamp(dot(u,v)/(dot(u,u)||1),0,1);return Math.hypot(v.x-t*u.x,v.y-t*u.y)};
 const nearest=(q,p)=>{let d=Infinity;for(let i=1;i<p.length;i++)d=Math.min(d,distance(q,p[i-1],p[i]));return d};
 const nearBoundary=q=>Math.min(nearest(q,outline),distance(q,outline.at(-1),outline[0]));
 const within=q=>inside(outline,q.x,q.y)||nearBoundary(q)<Math.max(3,Math.min(7,refPixels*.022));
 const pix=(x,y)=>{x=Math.round(x);y=Math.round(y);return x>=1&&y>=1&&x<w-1&&y<h-1?luma[y*w+x]:255};
 function evidence(x,y,nx,ny){let c=pix(x,y),v=0;for(let k of [2,4,6])v=Math.max(v,Math.min(pix(x-nx*k,y-ny*k)-c,pix(x+nx*k,y+ny*k)-c));return Math.min(15,v)}
 // Dynamic bridge tracks the same pencil stroke while penalizing lateral jumps.
 // Short and long gaps use the same evidence test; long gaps must be mostly visible.
 function bridge(a,b,limit=9,need=.73,allowOutside=false){
  const L=D(a,b);if(L<.5)return {p:[],ratio:1,strength:15};let n=Math.max(2,Math.ceil(L/3.5)),nx=(b.y-a.y)/L,ny=-(b.x-a.x)/L,R=Math.max(1,Math.round(limit)),W=R*2+1,dp=new Float32Array(W),next=new Float32Array(W),parents=new Int8Array((n+1)*W),scores=new Float32Array((n+1)*W);
  if(n>120||W>31)return null;
  for(let j=0;j<=n;j++){let t=j/n,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
   for(let k=-R;k<=R;k++){let X=x+nx*k,Y=y+ny*k,s=evidence(X,Y,nx,ny);if(!allowOutside&&!within({x:X,y:Y}))s=-8;scores[j*W+k+R]=s;
    const cost=-s*.85+Math.abs(k)*.32;if(j===0){next[k+R]=cost+Math.abs(k)*3;continue}
    let best=Infinity,u0=0;for(let u=Math.max(-R,k-3);u<=Math.min(R,k+3);u++){let z=dp[u+R]+(k-u)*(k-u)*.95;if(z<best){best=z;u0=u}}next[k+R]=best+cost+(j===n?Math.abs(k)*3:0);parents[j*W+k+R]=u0;
   }dp.set(next)
  }
  let k=0,z=Infinity;for(let i=-R;i<=R;i++)if(dp[i+R]<z){z=dp[i+R];k=i}
  let p=[],good=0,strength=0,gap=0,maxgap=0;for(let j=n;j>=0;j--){let t=j/n,s=scores[j*W+k+R];strength+=Math.max(0,s);if(s>=Math.max(2.5,faint*.76)){good++;gap=0}else{gap++;maxgap=Math.max(maxgap,gap)}if(j>0&&j<n)p.push({x:a.x+(b.x-a.x)*t+nx*k,y:a.y+(b.y-a.y)*t+ny*k});if(j)k=parents[j*W+k+R]}
  let ratio=good/(n+1);if(ratio<need||strength/(n+1)<Math.max(3.1,faint*.9)||maxgap*L/n>Math.max(12,Math.min(28,L*.15)))return null;
  return {p:p.reverse(),ratio,strength:strength/(n+1)};
 }
 function regular(p,closed=false){
  if(p.length<3)return p.slice();
  if(!closed){const a=p[0],b=p.at(-1),L=D(a,b);if(L>1&&p.every(q=>distance(q,a,b)<Math.max(1.4,Math.min(3.1,refPixels*.009))))return [a,b]}
  let q=closed?simplifyClosed(p,Math.max(1.3,Math.min(2.8,fitTol))):simplify(p,Math.max(1.2,Math.min(2.7,fitTol*.84)));
  if(!closed&&q.length>=4)for(let i=1;i<q.length-2;i++){let a=q[i-1],b=q[i],c=q[i+1],d=q[i+2];if(D(b,c)<Math.max(3,Math.min(5.2,refPixels*.017))&&D(a,b)>14&&D(c,d)>14&&dot(unit(sub(b,a)),unit(sub(d,c)))>.78){q.splice(i,2,{x:(b.x+c.x)/2,y:(b.y+c.y)/2})}}
  // A minor kink near a junction does not turn a guide into a curve.
  if(!closed&&q.length>2&&q.every(v=>distance(v,q[0],q.at(-1))<Math.max(1.7,Math.min(3.6,refPixels*.012))))return [q[0],q.at(-1)];
  return q;
 }
 const minLen=Math.max(9,Math.min(27,refPixels*.075)),longLen=Math.max(27,Math.min(65,refPixels*.17)),pList=[],dots=[];
 for(const v of input){if(v.p.length===1){dots.push(v);continue}if(v.closed){pList.push({...v,p:regular(v.p,true)});continue}
  // Separate abrupt junction hooks from the actual straight/curving trajectory.
  let a=0;
  for(let i=1;i<v.p.length-1;i++){let u=unit(sub(v.p[i],v.p[i-1])),b=unit(sub(v.p[i+1],v.p[i]));if(dot(u,b)<.54&&D(v.p[i],v.p[i-1])>2&&D(v.p[i+1],v.p[i])>2){let p=regular(v.p.slice(a,i+1));if(length(p)>=5)pList.push({p,closed:false});a=i}}
  let p=regular(v.p.slice(a));if(length(p)>=5)pList.push({p,closed:false});
 }
 function endpoint(v,head){const a=head?v.p[0]:v.p.at(-1);let b=a;for(let i=1;i<v.p.length;i++){b=head?v.p[i]:v.p[v.p.length-1-i];if(D(a,b)>=12)break}return{a,u:unit(sub(b,a)),L:length(v.p)}}
 // Merge the best compatible endpoints, then repeat after their tangent
 // changes. Bound complexity and use cheap geometry before raster tests.
 const maxGap=Math.max(18,Math.min(260,refPixels*.82));
 for(let pass=0;pass<32;pass++){
  const e=[];for(let i=0;i<pList.length;i++){const a=pList[i];if(a.closed||a.p.length<2)continue;for(const head of [true,false])e.push({...endpoint(a,head),i,head})}
  const candidates=[];
  for(let i=0;i<e.length;i++)for(let j=i+1;j<e.length;j++){const a=e[i],b=e[j];if(a.i===b.i)continue;let d=D(a.a,b.a);if(d>maxGap)continue;
   const u=unit(sub(b.a,a.a)),A=d<5?1:-dot(a.u,u),B=d<5?1:dot(b.u,u),match=-dot(a.u,b.u);
   if(match<.83||A<.70||B<.70||d>20&&Math.min(A,B,match)<.78||d>40&&Math.min(a.L,b.L)<longLen)continue;
   if(d>maxGap*.48&&Math.min(A,B,match)<.87)continue;
   candidates.push({a,b,d,score:d*.08+(2-A-B)*16+(1-match)*95+(d>25?2:0)-Math.min(3,(a.L+b.L)/170)});
  }
  candidates.sort((a,b)=>a.score-b.score);let picked=null;
  for(const q of candidates.slice(0,24)){
   let {a,b,d}=q,probe=d<6?{p:[],ratio:1}:bridge(a.a,b.a,Math.max(2,Math.min(10,d*.05)),d<24?.60:.74);
   if(!probe)continue;
   // Avoid accidentally crossing a real boundary or following the exterior.
   if(d>12&&probe.p.filter(v=>nearBoundary(v)<2.1).length>probe.p.length*.95)continue;
   picked={...q,probe};break
  }
  if(!picked)break;let {a,b,probe}=picked,pa=pList[a.i].p.slice(),pb=pList[b.i].p.slice();if(a.head)pa.reverse();if(!b.head)pb.reverse();
  let p=pa.concat(probe.p,pb).filter((v,i,l)=>!i||D(v,l[i-1])>1e-3);pList[a.i]={p:regular(p),closed:false};pList.splice(b.i,1)
 }
 // Extend existing strokes to nearby real junctions; tracks may contribute
 // evidence but are never imported as duplicate paths.
 function densePoints(p,step=4){const q=[];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],n=Math.max(1,Math.ceil(D(a,b)/step));for(let j=0;j<n;j++)q.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n})}q.push(p.at(-1));return q}
 function trimStraightTail(p){
  const q=densePoints(p,4),L=length(p);if(q.length<12)return p;let best=null;
  for(let i=0;i<p.length-1;i++)for(let j=i+1;j<p.length;j++){
   const a=p[i],b=p[j],len=D(a,b);if(len<L*.64)continue;const u=unit(sub(b,a)),normal={x:-u.y,y:u.x};let run=q.map(v=>Math.abs(dot(sub(v,a),normal))<=Math.max(2.4,Math.min(3.5,refPixels*.012)));
   const coverage=run.filter(Boolean).length/q.length;if(coverage<.82)continue;let first=run.indexOf(true),last=run.lastIndexOf(true);if(last-first<q.length*.76||run.slice(first,last+1).filter(Boolean).length/(last-first+1)<.94)continue;
   const t0=dot(sub(q[first],a),u),t1=dot(sub(q[last],a),u),score=coverage*L;
   if(score>(best?.score||0))best={p:[{x:a.x+u.x*t0,y:a.y+u.y*t0},{x:a.x+u.x*t1,y:a.y+u.y*t1}],score};
  }
  return best?.p||p;
 }
 for(const v of pList)if(!v.closed)v.p=trimStraightTail(v.p);
 // A track that partly overlaps a real curve may recover the missing
 // visible beginning or end. Only extend the endpoint whose direction
 // continues along that track.
 for(const v of pList){
  if(v.closed||v.p.length<3||length(v.p)<longLen)continue;
  for(const head of [true,false]){
   const p=head?v.p:[...v.p].reverse(),a=p[0],u=endpoint({p},true).u;let best=null;
   if(pList.some(o=>o!==v&&length(o.p)>longLen&&o.p.slice(1).some((b,i)=>distance(a,o.p[i],b)<14&&Math.abs(dot(u,unit(sub(b,o.p[i]))))<.58)))continue;
   for(const t of tracks){
    if(t.support<Math.max(5.5,faint*1.4)||t.insideCount<.72||t.nearEdge>.4)continue;
    for(const reverse of [false,true]){
     const q=densePoints(reverse?[...t.p].reverse():t.p,4);
     let k=-1,dist=Infinity;for(let i=4;i<q.length-5;i++){let d=D(q[i],a);if(d<dist){dist=d;k=i}}
     if(k<4||dist>9)continue;
     if(dot(u,unit(sub(q[Math.min(k+5,q.length-1)],q[k])))<.87)continue;
     let overlap=0;for(let i=k;i<q.length;i++)if(nearest(q[i],p)<6)overlap++;if(overlap<7||overlap/(q.length-k)<.5)continue;
     let start=k-1;while(start>0&&within(q[start-1])&&nearBoundary(q[start-1])>1.4)start--;
     if(D(q[start],a)<Math.max(23,minLen*1.2))continue;
     let ext=q.slice(start,k),probable=true,hits=0,total=0,contrast=0;
     for(let i=1;i<ext.length;i++){if(!within(ext[i]))probable=false;let a=ext[i-1],b=ext[i],d=D(a,b),nx=(b.y-a.y)/(d||1),ny=(a.x-b.x)/(d||1);let e=0;
      for(let z=-2;z<=2;z++)e=Math.max(e,evidence((a.x+b.x)/2+z*nx,(a.y+b.y)/2+z*ny,nx,ny));
      hits+=+(e>=Math.max(5,faint*1.25));contrast+=e;total++;
      if(i>=4){let u=unit(sub(ext[i-2],ext[i-4])),v=unit(sub(ext[i],ext[i-2]));if(dot(u,v)<.55)probable=false}
     }
     if(!probable||hits/Math.max(1,total)<.79||contrast/Math.max(1,total)<6.5)continue;
     const score=overlap+D(q[start],a)/8;if(score>(best?.score||0))best={p:ext.concat(p),score}
    }
   }
   if(best){let p=regular(best.p);v.p=head?p:p.reverse()}
  }
 }
 // Use a neighboring overlapping path for the same purpose. A separate
 // parallel line is retained unless there is sustained sub-stroke overlap.
 for(let pass=0;pass<8;pass++){
  let best=null;
  for(let i=0;i<pList.length;i++){let a=pList[i];if(a.closed||length(a.p)<minLen)continue;
   for(let j=0;j<pList.length;j++){if(i===j)continue;let b=pList[j];if(b.closed||length(b.p)<minLen)continue;
    for(const head of [false,true]){
     const p=head?[...a.p].reverse():a.p,tip=p.at(-1),u=endpoint({p},false).u;
     for(const reverse of [false,true]){
      let q=densePoints(reverse?[...b.p].reverse():b.p),k=-1,d0=Infinity;
      for(let z=3;z<q.length-2;z++){const d=D(tip,q[z]);if(d<d0){d0=d;k=z}}
      if(k<3||d0>4.5||D(tip,q.at(-1))<10||dot(u,unit(sub(q[k],q[Math.max(0,k-4)])))>-.73)continue;
      const overlap=q.slice(0,k+1).filter(v=>nearest(v,p)<3.3).length;if(overlap<4||overlap/(k+1)<.72)continue;
      let score=overlap+D(tip,q.at(-1))*.08-d0;if(score>(best?.score||0))best={i,j,p:regular(p.concat(q.slice(k+1))),head,score};
     }
    }
   }
  }
  if(!best)break;let {i,j,p,head}=best;pList[i].p=head?p.reverse():p;pList.splice(j,1);
 }

 // A junction is a corner, not an invitation to join unrelated strokes.
 function splitSharpPaths(){
  const out=[];for(const v of pList){if(v.closed||v.p.length<3){out.push(v);continue}let p=v.p,start=0;
   for(let i=1;i<p.length-1;i++){let a=p[Math.max(start,i-1)],b=p[i],c=p[i+1];if(D(a,b)<2||D(c,b)<2)continue;let u=unit(sub(b,a)),z=unit(sub(c,b));
    if(dot(u,z)<.70&&D(a,b)+D(c,b)>12){let q=regular(p.slice(start,i+1));if(length(q)>=5)out.push({...v,p:q});start=i}}
   let q=regular(p.slice(start));if(length(q)>=5)out.push({...v,p:q});
  }pList.splice(0,pList.length,...out)
 }
 splitSharpPaths();
 // Extend a real line along its own tangent to intersections/edge; require
 // a visible stroke through the extension, then terminate on the intersection.
 const maxExtend=Math.max(13,Math.min(100,refPixels*.31));
 function inter(a,u,c,d){const v=sub(d,c),den=u.x*v.y-u.y*v.x;if(Math.abs(den)<1e-7)return null;const r=sub(c,a),t=(r.x*v.y-r.y*v.x)/den,s=(r.x*u.y-r.y*u.x)/den;if(t<1||t>maxExtend||s<-.01||s>1.01)return null;return {x:a.x+u.x*t,y:a.y+u.y*t,t}}
 const boundary=outline.concat(outline[0]);
 for(let extensionPass=0;extensionPass<2;extensionPass++)for(const v of pList){
  if(v.closed||length(v.p)<minLen)continue;
  for(const head of [true,false]){
   let {a,u}=endpoint(v,head);
   if(pList.some(o=>o!==v&&!o.closed&&length(o.p)>=6&&length(o.p)<minLen*1.6&&[true,false].some(h=>{const z=endpoint(o,h);return D(a,z.a)<8&&Math.abs(dot(u,z.u))>.23&&Math.abs(dot(u,z.u))<.97})))continue;
   u={x:-u.x,y:-u.y};let hits=[];
   for(let j=1;j<boundary.length;j++){const z=inter(a,u,boundary[j-1],boundary[j]);if(z)hits.push({...z,border:true})}
   for(const o of pList){if(o===v||length(o.p)<minLen)continue;for(let i=1;i<o.p.length;i++){const z=inter(a,u,o.p[i-1],o.p[i]);if(z)hits.push(z)}}
   const snapRad=Math.max(3,Math.min(10,refPixels*.033));let extra=[];
   for(const z of hits.filter(z=>z.border))for(const c of outline){if(D(c,z)<=snapRad&&dot(sub(c,a),u)>1){extra.push({...c,t:D(a,c),border:true})}}
   hits.push(...extra);hits.sort((a,b)=>b.t-a.t);let best=null,score=-Infinity;
   for(const z of hits.slice(0,16)){if(!within(z))continue;let probe=z.t<5?{p:[],ratio:1,strength:12}:bridge(a,z,Math.max(2,Math.min(4,z.t*.08)),z.t>20?.79:.69);if(!probe||z.t>20&&probe.strength<5.6||probe.p.some(q=>!within(q)))continue;
    const v0=unit(sub(z,a)),angle=dot(v0,u);if(angle<.94)continue;
    const offset=probe.p.length?probe.p.reduce((s,q)=>s+distance(q,a,z),0)/probe.p.length:0;
    let value=z.t*.018+probe.ratio*4+probe.strength*.08-offset*.18+(z.border?.3:0);
    if(value>score){score=value;best={...z,probe}}
   }
   if(best){let p=v.p.slice(),extension=regular([a,...best.probe.p,{x:best.x,y:best.y}]);if(head)p.unshift(...extension.slice(1).reverse());else p.push(...extension.slice(1));v.p=regular(p)}
  }
 }
 function exteriorLeader(v){
  let L=length(v.p);if(v.closed||L>Math.max(35,Math.min(140,refPixels*.45)))return false;
  for(const head of [true,false]){let {a,u}=endpoint(v,head);u={x:-u.x,y:-u.y};if(nearBoundary(a)>Math.max(10,Math.min(27,refPixels*.09)))continue;let outside=0,yes=0,insideInk=0;
   for(let t=3;t<Math.min(55,refPixels*.2);t+=3){let q={x:a.x+u.x*t,y:a.y+u.y*t},s=0;for(let z=-4;z<=4;z++)s=Math.max(s,evidence(q.x-u.y*z,q.y+u.x*z,-u.y,u.x));if(!within(q)){outside++;if(s>=Math.max(3,faint*.9))yes++}else if(s>=Math.max(3,faint*.9))insideInk++}
   if(outside>=5&&yes/outside>=.48&&yes>=4)return true;
  }
  return false;
 }


 // Preserve a short coherent branch of a real curved junction if both
 // ends meet the same long straight construction guide, and the middle
 // bends away from it. Exterior annotation leaders cannot meet this test.
 splitSharpPaths();
 const straightGuides=pList.filter(v=>!v.closed&&length(v.p)>longLen*1.8&&v.p.every(q=>distance(q,v.p[0],v.p.at(-1))<Math.max(2.5,Math.min(6,refPixels*.021))));
 for(const v of pList){if(v.closed||v.p.length<3)continue;
  for(const head of [true,false]){let p=head?[...v.p]:[...v.p].reverse();
   for(const o of straightGuides){if(o===v||straightGuides.includes(v))continue;
    if(nearBoundary(p[0])>10&&Math.min(D(p[0],o.p[0]),D(p[0],o.p.at(-1)))<14)continue;
    let q=densePoints(p,3),n=0;while(n<q.length-3&&nearest(q[n],o.p)<Math.max(5,Math.min(9,refPixels*.032)))n++;
    if(n>=7&&n<q.length-3&&D(q[0],q[n-1])>minLen){let k=n-1;while(k>0&&nearest(q[k],o.p)>2.6)k--;let s=regular(q.slice(k));if(length(s)>minLen){v.p=head?s:s.reverse();p=s}break}
   }
  }
 }
 for(const v of input){if(v.closed||v.p.length<3)continue;let L=length(v.p);if(L<minLen*.72||L>longLen*1.65||v.p.some(p=>!within(p)))continue;
  let same=straightGuides.find(o=>nearest(v.p[0],o.p)<5&&nearest(v.p.at(-1),o.p)<5&&Math.max(...v.p.map(q=>nearest(q,o.p)))>Math.max(4,refPixels*.015));
  if(!same||exteriorLeader(v))continue;
  const q=densePoints(v.p);if(q.filter(x=>pList.some(k=>nearest(x,k.p)<2.6)).length/q.length>.85)continue;
  pList.push({p:regular(v.p),closed:false,branch:true});
 }

 // Prefer long coherent strokes to contained duplicates while keeping
 // neighboring parallel strokes separated (distance and direction both).
 const kept=[];
 for(const v of pList.sort((a,b)=>length(b.p)-length(a.p))){
  const L=length(v.p);let support=0,observations=0,contrast=0;
  for(let i=1;i<v.p.length;i++){let a=v.p[i-1],b=v.p[i],d=D(a,b),nx=(b.y-a.y)/(d||1),ny=(a.x-b.x)/(d||1);for(let t=2;t<d;t+=5){let f=t/d,e=0;for(let z=-3;z<=3;z++)e=Math.max(e,evidence(a.x+(b.x-a.x)*f+z*nx,a.y+(b.y-a.y)*f+z*ny,nx,ny));support+=+(e>=Math.max(2.6,faint*.8));contrast+=e;observations++}}
  if(L>minLen&&observations>=5&&(support/observations<.61||contrast/observations<3.6))continue;
  const anchorShort=L<minLen*1.55&&pList.some(k=>k!==v&&length(k.p)>longLen*2&&[k.p[0],k.p.at(-1)].some(a=>D(a,v.p[0])<7||D(a,v.p.at(-1))<7));if(L<5||!v.branch&&!anchorShort&&L>minLen*.85&&exteriorLeader(v))continue;
  const q=[];for(let i=1;i<v.p.length;i++){let a=v.p[i-1],b=v.p[i],d=D(a,b),n=Math.max(1,Math.ceil(d/6));for(let j=0;j<n;j++)q.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n})}q.push(v.p.at(-1));
  const duplicates=q.filter(x=>kept.some(k=>nearest(x,k.p)<2.8)).length/q.length;if(duplicates>.80||L<maxGap*.8&&q.filter(x=>kept.some(k=>length(k.p)>4*L&&nearest(x,k.p)<5.8)).length/q.length>.80)continue;
  const border=q.filter(x=>nearBoundary(x)<2.6).length/q.length;if(border>.73&&L>minLen)continue;
  if(L<Math.max(minLen,longLen*.83)&&!v.closed&&!v.branch&&!anchorShort){
   // Retain a short intentional mark only if strong and attached in an
   // intelligible way to a long path (arrow at an end, or long notch).
   let strong=0;for(let i=1;i<v.p.length;i++){let a=v.p[i-1],b=v.p[i],d=D(a,b),nx=(b.y-a.y)/(d||1),ny=(a.x-b.x)/(d||1);strong+=evidence((a.x+b.x)/2,(a.y+b.y)/2,nx,ny)}strong/=Math.max(1,v.p.length-1);
   let attached=kept.some(k=>length(k.p)>longLen&&[k.p[0],k.p.at(-1)].some(a=>D(a,v.p[0])<9||D(a,v.p.at(-1))<9));
   if(!attached||strong<5||L<Math.max(5,minLen*.33))continue;
  }
  let p=regular(v.p,!!v.closed);if(p.length<2)continue;kept.push({p,closed:!!v.closed,curved:!v.closed&&p.length>2&&!straightGuides.includes(v)});
 }
 for(const v of dots){const a=v.p[0],x=Math.round(a.x),y=Math.round(a.y);let c=255,s=0,count=0;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)c=Math.min(c,pix(x+i,y+j));for(const d of [[-5,0],[5,0],[0,-5],[0,5],[-4,-4],[4,4],[4,-4],[-4,4]]){s+=pix(x+d[0],y+d[1]);count++}let dark=0,far=0;const threshold=(s/count+c)*.5;for(let j=-10;j<=10;j++)for(let i=-10;i<=10;i++)if(pix(x+i,y+j)<threshold){if(i*i+j*j<36)dark++;else far++}if(dark>=4&&far<Math.max(4,dark*.55)&&s/count-c>=28&&nearBoundary(a)>8&&!kept.some(k=>nearest(a,k.p)<9)&&!annotationRegions.some(r=>a.x>=r.x&&a.x<=r.X&&a.y>=r.y&&a.y<=r.Y))kept.push(v)}

 // Final constrained junction pass. Recover topology, not just visible
 // fragments. Shared endpoints are exact; curves never consume the leader
 // past a construction intersection. All distances are in source pixels.
 function completeJunctions(){
  const near=Math.max(3,Math.min(8,refPixels*.023)), gap=Math.max(8,Math.min(27,refPixels*.085));
  const len=v=>length(v.p), lineLike=v=>!v.closed&&v.p.length>=2&&len(v)>longLen*1.6&&v.p.every(q=>distance(q,v.p[0],v.p.at(-1))<near*.85);
  const lineproj=(q,a,b)=>{const u=sub(b,a),t=clamp(dot(sub(q,a),u)/(dot(u,u)||1),0,1);return{x:a.x+u.x*t,y:a.y+u.y*t}};
  const proj=(q,p)=>{let best=null;for(let i=1;i<p.length;i++){let z=lineproj(q,p[i-1],p[i]),d=D(z,q);if(!best||d<best.d)best={...z,d,i}}return best};
  function ray(a,u,c,d){let v=sub(d,c),r=sub(c,a),den=u.x*v.y-u.y*v.x;if(Math.abs(den)<1e-7)return null;let t=(r.x*v.y-r.y*v.x)/den,b=(r.x*u.y-r.y*u.x)/den;return b>=-.005&&b<=1.005?{x:a.x+u.x*t,y:a.y+u.y*t,t}:null}
  // A nearly collinear pair separated by a small scan break is a single
  // editable guide. Do not combine parallel strokes with distinct axes.
  function mergeClose(){
   for(let pass=0;pass<8;pass++){let best=null;
    for(let i=0;i<kept.length;i++){let a=kept[i];if(a.closed||a.p.length<2||len(a)<longLen)continue;
     for(let j=i+1;j<kept.length;j++){let b=kept[j];if(b.closed||b.p.length<2||len(b)<minLen)continue;
      for(const ah of [true,false])for(const bh of [true,false]){let A=endpoint(a,ah),B=endpoint(b,bh),d=D(A.a,B.a);if(d>gap)continue;let q=unit(sub(B.a,A.a)),m=-dot(A.u,B.u);if(m<(d<near?.975:.87)||d>.02&&(-dot(A.u,q)<.70||dot(B.u,q)<.70))continue;
       let ev=d<near?{p:[],ratio:1}:bridge(A.a,B.a,Math.max(2,near*.65),.57);if(!ev)continue;let score=d+30*(1-m);if(!best||score<best.score)best={i,j,ah,bh,ev,score};
      }
     }
    }
    if(!best)break;let {i,j,ah,bh,ev}=best,a=kept[i],b=kept[j],pa=ah?[...a.p].reverse():a.p,pb=bh?b.p:[...b.p].reverse(),p=regular(pa.concat(ev.p,pb).filter((q,i,p)=>!i||D(q,p[i-1])>.01));kept[i]={...a,p,curved:p.length>2};kept.splice(j,1);
   }
  }
  // Split diagonal-to-axis amalgamations at a strongly evidenced crossing
  // when a separate stroke already enters the same junction.
  for(let i=0;i<kept.length;i++){let v=kept[i];if(v.closed||v.p.length<3)continue;let p=v.p;
   for(let j=1;j<p.length-1;j++){let a=p[j-1],b=p[j],c=p[j+1],u=unit(sub(b,a)),z=unit(sub(c,b));if(D(a,b)<longLen*.6||D(b,c)<longLen*.6||dot(u,z)>.955)continue;
    let crossing=kept.some(o=>o!==v&&o.p.length>=2&&len(o)>longLen&&nearest(b,o.p)<near&&[o.p[0],o.p.at(-1)].some(q=>D(q,b)<near*2));
    if(!crossing)continue;let pa=regular(p.slice(0,j+1)),pb=regular(p.slice(j));kept[i]={...v,p:pa,curved:pa.length>2};kept.push({...v,p:pb,curved:pb.length>2});break;
   }
  }
  mergeClose();
  // Extend a line up to its actual boundary when directional evidence
  // continues past the extracted fragment. A free end with no ink stays free.
  for(const g of kept.filter(lineLike)){
   for(const head of [true,false]){let e=endpoint(g,head),u={x:-e.u.x,y:-e.u.y},hits=[];
    for(let i=1;i<boundary.length;i++){let a=ray(e.a,u,boundary[i-1],boundary[i]);if(a&&a.t>.25&&a.t<Math.min(150,refPixels*.42))hits.push(a)}
    hits.sort((a,b)=>a.t-b.t);let a=hits[0];if(!a)continue;
    let ev=a.t<near?{ratio:1,p:[]}:bridge(e.a,a,Math.max(3,Math.min(9,near)),.68);
    if(!ev)continue;let p=g.p.slice();if(head)p.unshift({x:a.x,y:a.y});else p.push({x:a.x,y:a.y});g.p=regular(p);g.curved=g.p.length>2;
   }
  }
  for(const v of kept){if(v.closed||v.p.length!==3)continue;
   for(const head of [true,false]){
    let p=head?v.p:[...v.p].reverse(),a=p[0],b=p[1],c=p[2],L=D(b,c),l=D(a,b);if(l>Math.min(L*.52,gap*1.5)||L<minLen||nearBoundary(a)>gap*1.5)continue;
    let u=unit(sub(b,c));if(dot(u,unit(sub(a,b)))>.91)continue;let hits=[];
    for(let j=1;j<boundary.length;j++){let q=ray(b,u,boundary[j-1],boundary[j]);if(q&&q.t>1&&q.t<Math.min(gap*2.8,l*2.4+near))hits.push(q)}
    hits.sort((a,b)=>a.t-b.t);let q=hits[0];if(!q)continue;const ev=bridge(b,q,Math.max(2,near*.56),.78);if(!ev||ev.strength<5.8)continue;
    let z=[{x:q.x,y:q.y},c];v.p=head?z:z.reverse();v.curved=false;break;
   }
  }
  // A shallow curve touching a long guide can disappear in the skeleton
  // where their pencil strokes coincide. Reconstruct only to a second
  // observed intersecting guide, never past that joint into an annotation.
  for(const v of kept.slice()){
   if(!v.curved||v.closed||v.p.length<3||len(v)<longLen)continue;
   let best=null;
   for(const reverse of [false,true]){
    const p=reverse?[...v.p].reverse():v.p.slice(),dense=densePoints(p,3);
    for(const g of kept.filter(lineLike)){if(g===v)continue;
     const ax=unit(sub(g.p.at(-1),g.p[0]));let seed=-1,dir;
     for(let i=Math.max(2,Math.floor(dense.length*.48));i<dense.length;i++){
      let q=dense[i],d=nearest(q,g.p),t=unit(sub(q,dense[Math.max(0,i-4)]));
      if(d<near*1.4&&Math.abs(dot(t,ax))>.77){seed=i;dir=dot(t,ax)>=0?ax:{x:-ax.x,y:-ax.y};break}
     }
     if(seed<0)continue;let a=dense[seed];
     // The prior curve must actually approach the guide, rather than be
     // a nearly parallel line sitting next to it.
     if(Math.max(...dense.slice(0,seed).map(q=>nearest(q,g.p)))<near*2.5)continue;
     for(const o of kept){if(o===v||o===g||o.closed||o.p.length<2||len(o)<longLen*1.5)continue;
      for(const head of [true,false]){
       const ep=endpoint(o,head),along=dot(sub(ep.a,a),dir),normal=nearest(ep.a,g.p);
       if(along<near*2||along>Math.min(155,Math.max(refPixels*.36,(chosen.X-chosen.x0)*.29,(chosen.Y-chosen.y0)*.12))||normal>gap*1.3||Math.abs(dot(ep.u,dir))>.60)continue;
       // Candidate actual junctions include the observed end and nearby
       // directional-track samples on its continuation. Prefer a junction
       // on the same side as the approaching curve, away from the guide.
       const side=Math.sign((dense[0].x-g.p[0].x)*(-dir.y)+(dense[0].y-g.p[0].y)*dir.x)||1;
       let targets=[ep.a],back={x:-ep.u.x,y:-ep.u.y};
       for(const t of tracks){if(t.support<5||t.p.length<2||nearest(ep.a,t.p)>near+3)continue;
        for(const q of densePoints(t.p,3)){let dx=sub(q,ep.a),u=dot(dx,back);if(u>=-near&&u<gap*1.2&&D(q,ep.a)<gap*1.35&&Math.abs(dx.x*back.y-dx.y*back.x)<near*1.8)targets.push(q)}
       }
       const normalSide=q=>side*((q.x-g.p[0].x)*(-dir.y)+(q.y-g.p[0].y)*dir.x);
       targets=targets.filter(q=>normalSide(q)>Math.max(2,near*.60)&&normalSide(q)<gap*1.4&&dot(sub(q,a),dir)>near*2);
       targets.sort((a,b)=>normalSide(b)-normalSide(a));
       for(const q of targets.slice(0,12)){
        let d=D(a,q),probe=bridge(a,q,Math.max(4,Math.min(14,Math.max(near*1.5,d*.14))),.65);if(!probe)continue;
        // Reject a straight shortcut following the writing leader: the
        // supported continuation has to return to the observed joint.
        let rise=normalSide(q),traced=[a,...probe.p,q],close=traced.some(z=>nearest(z,g.p)<near);
        if(!close||rise<near*.6||probe.strength<4.6)continue;
        let m=0;for(let j=0;j<traced.length;j++)if(j>0&&j<traced.length-1)m=Math.max(m,distance(traced[j],a,q));
        const score=probe.ratio*8+probe.strength*.22+rise*.035-D(q,ep.a)*.105+Math.min(2,m*.25);
        if(!best||score>best.score)best={reverse,dense,seed,a,q,probe,o,g,head,score};
       }
      }
     }
    }
   }
   if(best){let {reverse,dense,seed,q,probe,o,g,head}=best;
    // The three real construction traces meet at the guide itself. The
    // tiny hook above it was a scan remnant, not a second CAD junction.
    // Intersect the longer lateral leg with the actual transverse guide.
    let op=head?o.p.slice():o.p.slice().reverse(),joint=null;
    for(let j=1;j<Math.min(4,op.length);j++){
     const a=op[j-1],b=op[j],L=D(a,b);if(L<near*1.35)continue;
     const u=unit(sub(b,a));
     for(let h=1;h<g.p.length;h++){
      const z=ray(a,u,g.p[h-1],g.p[h]);if(!z||D(q,z)>gap*1.6||z.t>Math.min(L,gap*1.65)||z.t< -gap*1.65)continue;
      if(!joint||D(q,z)<joint.d)joint={x:z.x,y:z.y,d:D(q,z),j};
     }
     if(joint)break;
    }
    if(!joint){const z=proj(q,g.p);if(z&&z.d<gap*1.4)joint={x:z.x,y:z.y,d:z.d,j:1}}
    if(joint){
     const J={x:joint.x,y:joint.y},raw=dense.slice(0,seed+1).concat(probe.p,[q]);
     // Distribute the small adjustment over the final short stretch to
     // avoid an artificial elbow or a separate branch beyond the node.
     let remaining=0;const total=Math.max(near*3,Math.min(55,D(q,J)*3+near*2));
     for(let i=raw.length-1;i>=0;i--){if(i<raw.length-1)remaining+=D(raw[i],raw[i+1]);if(remaining>total)break;
      const f=Math.max(0,1-remaining/total);raw[i]={x:raw[i].x+(J.x-q.x)*f*f,y:raw[i].y+(J.y-q.y)*f*f};
     }
     raw[raw.length-1]=J;
     let p=regular(raw);p[p.length-1]=J;v.p=reverse?p.reverse():p;v.curved=v.p.length>2;
     op=[J,...op.slice(joint.j).filter((p,i)=>i||D(J,p)>.05)];o.p=head?op:op.reverse();
     // A straight transverse guide remains straight/continuous up to the
     // common node, instead of preserving a small jagged scan excursion.
     const ga=g.p[0],gb=g.p.at(-1);
     if(g.p.every(p=>distance(p,ga,gb)<Math.max(near,refPixels*.021))){
      g.p=[ga,J,gb].filter((p,i,a)=>i===0||D(p,a[i-1])>.05);g.curved=false;
     }
    }else{
     let p=regular(dense.slice(0,seed+1).concat(probe.p,[q]));v.p=reverse?p.reverse():p;v.curved=v.p.length>2;
     let op=o.p.slice(),tip=head?op[0]:op.at(-1);if(D(q,tip)>near*.8){if(head)op.unshift(q);else op.push(q)}else if(head)op[0]=q;else op[op.length-1]=q;o.p=op;
    }
    // Separate duplicate short continuation, while keeping other independent
    // marks and actual arrowheads.
    for(let j=kept.length-1;j>=0;j--){let b=kept[j];if(b===v||b===o||b.closed||b.p.length<2||len(b)>longLen*1.25)continue;
     const samples=densePoints(b.p,3);
     if(samples.filter(z=>nearest(z,v.p)<near*1.1||nearest(z,o.p)<near*.8).length/samples.length>.84)kept.splice(j,1)
    }
   }
  }
  // Restore the shared origin of a straight and curved branch that
  // genuinely run together briefly before separating. Never extend a
  // curve across a clean blank area.
  for(const v of kept){if(!v.curved||v.closed||v.p.length<3||len(v)<longLen)continue;
   for(const head of [true,false]){let p=head?v.p:[...v.p].reverse(),e=endpoint({p},true),best=null;
    for(const o of kept.filter(lineLike)){if(o===v||nearest(e.a,o.p)>gap*1.6)continue;
     for(const q of [o.p[0],o.p.at(-1)]){let d=D(q,e.a),dir=unit(sub(q,e.a));if(d<.02||d>Math.min(195,Math.max(refPixels*.63,(chosen.X-chosen.x0)*.43,(chosen.Y-chosen.y0)*.31))||nearBoundary(q)<near*1.6)continue;
      const proj0=proj(q,p);
      if(proj0&&proj0.i===1&&proj0.d<near&&d<gap*1.65&&dot(dir,e.u)>.40){let score=6-proj0.d*.1;if(!best||score>best.score)best={q,probe:{p:[]},score,trim:true};continue}
      if(d<near*1.4){let score=5-d*.1;if(!best||score>best.score)best={q,probe:{p:[]},score,trim:true};continue}
      if(nearest(e.a,o.p)>near*1.8)continue;
      if(dot(dir,e.u)>-.78)continue;
      let probe=bridge(e.a,q,Math.max(3,near),.76);if(!probe)continue;
      let score=3+probe.ratio-d*.003;if(!best||score>best.score)best={q,probe,score,trim:false};
     }
    }
    if(best){let q=regular([best.q,...best.probe.p.slice().reverse(),...p.slice(best.trim?1:0)].filter((x,i,a)=>!i||D(x,a[i-1])>.02));v.p=head?q:q.reverse()}
   }
  }
  // Snap short end gaps to an actual intersection, not to an arbitrary
  // nearby parallel line. Preserve exact shared positions.
  for(const v of kept){if(v.closed||v.p.length<2||len(v)<minLen)continue;
   for(const head of [true,false]){
    const e=endpoint(v,head),u={x:-e.u.x,y:-e.u.y};let hits=[];
    for(const other of kept){if(other===v||other.p.length<2||len(other)<minLen)continue;
     for(let i=1;i<other.p.length;i++){let q=ray(e.a,u,other.p[i-1],other.p[i]);if(q&&q.t>=-near*.25&&q.t<=near*1.65&&Math.abs(dot(u,unit(sub(other.p[i],other.p[i-1]))))<.87)hits.push(q)}
    }
    for(let i=1;i<boundary.length;i++){let q=ray(e.a,u,boundary[i-1],boundary[i]);if(q&&q.t>=-near*.25&&q.t<near*(lineLike(v)?2.2:1.65))hits.push(q)}
    hits.sort((a,b)=>Math.abs(a.t)-Math.abs(b.t));let q=hits[0];if(!q)continue;let p=v.p.slice();if(head)p[0]={x:q.x,y:q.y};else p[p.length-1]={x:q.x,y:q.y};if(D(p[0],p.at(-1))>.01)v.p=p;
   }
  }
  mergeClose();
  // Join overlapping pieces of one continuous stroke at their common
  // direction. Trim an overlap rather than drawing the same line twice.
  for(let pass=0;pass<9;pass++){
   let best=null;
   for(let i=0;i<kept.length;i++){let a=kept[i];if(a.closed||a.p.length<2||len(a)<longLen)continue;
    for(let j=0;j<kept.length;j++){let b=kept[j];if(j===i||b.closed||b.p.length<2||len(b)<minLen)continue;
     for(const revA of [true,false])for(const revB of [true,false]){
      let p=revA?[...a.p].reverse():a.p,q=revB?[...b.p].reverse():b.p,z=proj(q[0],p);if(!z||z.d>near*.80)continue;
      let tail=[z,...p.slice(z.i)],L=length(tail);if(L>Math.min(gap*2.3,len(b)*.65)||L<.05)continue;
      let dir=unit(sub(p[z.i],p[z.i-1])),dir2=endpoint({p:q},true).u;
      if(dot(dir,dir2)<.97)continue;
      let samples=densePoints(tail,3),cover=samples.filter(x=>nearest(x,q)<Math.max(2.5,near*.60)).length/samples.length;
      if(cover<.73)continue;
      let combined=regular(p.slice(0,z.i).concat(q));if(combined.length<2||length(combined)<Math.max(len(a),len(b))*.95)continue;
      const score=cover*6+Math.min(3,L*.05)-z.d*.45;if(!best||score>best.score)best={i,j,p:combined,score};
     }
    }
   }
   if(!best)break;kept[best.i]={...kept[best.i],p:best.p,curved:best.p.length>2};kept.splice(best.j,1);
  }
  // Remove a raster spur that goes back to its own point. Preserve true
  // angular changes and the distinct endpoints of short construction marks.
  for(const v of kept){if(v.closed||v.p.length<4||len(v)<longLen*2)continue;let p=v.p.slice();
   for(let i=1;i<p.length-1;i++){
    let a=p[i-1],b=p[i],c=p[i+1],A=D(a,b),B=D(b,c);
    if(A<gap&&B<gap&&D(a,c)<near*1.15&&dot(unit(sub(b,a)),unit(sub(c,b)))<-.5){p.splice(i,2);i=Math.max(0,i-2)}
   }
   if(p.length>=2){v.p=p;v.curved=p.length>2}
  }
  for(let j=kept.length-1;j>=0;j--){let v=kept[j];if(!v.closed&&v.p.length>=2&&len(v)<minLen*.82&&exteriorLeader(v))kept.splice(j,1)}
  // Tiny single-ended handwriting remnants near an edge may cling to
  // the middle of a guide. Keep actual edge notches, connected branches
  // and arrowheads at the end of a guide.
  for(let j=kept.length-1;j>=0;j--){
   const v=kept[j];if(v.closed||v.p.length!==2||len(v)>Math.max(5,minLen*.47))continue;
   const a=v.p[0],b=v.p[1],L=len(v);
   if(Math.min(nearBoundary(a),nearBoundary(b))<near*1.5||Math.min(nearBoundary(a),nearBoundary(b))>Math.max(16,refPixels*.16))continue;
   const guides=kept.filter(o=>o!==v&&!o.closed&&o.p.length>=2&&len(o)>longLen*1.5);
   const attached=(q)=>guides.some(o=>nearest(q,o.p)<Math.max(.7,near*.14));
   const end=(q)=>guides.some(o=>Math.min(D(q,o.p[0]),D(q,o.p.at(-1)))<Math.max(3,near));
   if(end(a)||end(b))continue;
   if(attached(a)!==attached(b)&&Math.max(...[a,b].map(q=>Math.min(...guides.map(o=>nearest(q,o.p)))))>Math.max(1.3,L*.4))kept.splice(j,1);
  }
  // If tracing merged a curved branch into the transverse guide after
  // their real three-way junction, remove only the duplicated continuation.
  // The independent transverse guide already represents that geometry.
  for(const v of kept){
   if(v.closed||!v.curved||v.p.length<4)continue;
   for(const head of [false,true]){
    let p=head?v.p.slice().reverse():v.p.slice(),best=null;
    for(const g of kept){
     if(g===v||g.closed||!lineLike(g)||len(g)<longLen*2)continue;
     if(nearest(p.at(-1),g.p)>near*.34)continue;
     for(let j=p.length-2;j>=2;j--){
      const J=p[j],foot=proj(J,g.p);
      if(!foot||foot.d>near*.34||p.slice(j).some(x=>nearest(x,g.p)>near*.34))break;
      if(length(p.slice(j))<near*2)continue;
      const lateral=kept.find(o=>o!==v&&o!==g&&!o.closed&&len(o)>longLen&&[o.p[0],o.p.at(-1)].some(x=>D(x,J)<near*.55));
      if(!lateral)continue;
      const end=D(lateral.p[0],J)<D(lateral.p.at(-1),J)?0:lateral.p.length-1,shared={x:foot.x,y:foot.y};
      if(!best||j<best.j)best={j,lateral,end,shared};
     }
    }
    if(best){let q=p.slice(0,best.j+1);q[q.length-1]=best.shared;v.p=head?q.reverse():q;best.lateral.p[best.end]=best.shared;break}
   }
  }
  // Suppress small duplicated strokes only when their samples coincide
  // with a longer recovered branch; real darts/parallel guides remain.
  for(let i=kept.length-1;i>=0;i--){let a=kept[i];if(a.closed||a.p.length<2)continue;let q=densePoints(a.p,3),L=len(a);
   if(kept.some(b=>a!==b&&!b.closed&&b.p.length>=2&&len(b)>L*1.45&&q.filter(z=>nearest(z,b.p)<Math.max(3.2,near*.68)).length/q.length>.86))kept.splice(i,1)
  }
 }
 completeJunctions();
 // Clip only to the actual closed polygon, including exact intersections.
 const clipped=[];
 for(const v of kept){if(v.closed||v.p.length===1){clipped.push(v);continue}
  let run=[];const flush=()=>{if(run.length>=2&&length(run)>1.4){let p=regular(run);clipped.push({...v,p,curved:p.length>2&&v.curved})}run=[]};
  for(let i=1;i<v.p.length;i++){let a=v.p[i-1],b=v.p[i],u=sub(b,a),ts=[0,1];
   for(let j=1;j<boundary.length;j++){const c=boundary[j-1],d=boundary[j],z=sub(d,c),den=u.x*z.y-u.y*z.x;if(Math.abs(den)<1e-8)continue;let r=sub(c,a),t=(r.x*z.y-r.y*z.x)/den,f=(r.x*u.y-r.y*u.x)/den;if(t>1e-7&&t<1-1e-7&&f>=0&&f<=1)ts.push(t)}
   ts.sort((a,b)=>a-b);for(let j=1;j<ts.length;j++){let l=ts[j-1],r=ts[j];if(r-l<1e-8)continue;let t=(l+r)/2,q={x:a.x+u.x*t,y:a.y+u.y*t};if(!inside(outline,q.x,q.y)&&nearBoundary(q)>.10){flush();continue}let x={x:a.x+u.x*l,y:a.y+u.y*l},y={x:a.x+u.x*r,y:a.y+u.y*r};if(run.length&&D(run.at(-1),x)>.01)flush();if(!run.length)run.push(x);if(D(run.at(-1),y)>.001)run.push(y)}
  }flush()
 }
 return clipped;
}

 // A grainline is an annotation, not a cutting/construction stroke.
 // Detect the straight shaft and its short inward-facing arrow wings
 // together, independently of orientation. A plain straight guide is
 // never discarded on length or orientation alone.
 function stripGrainlines(paths,raw){
  if(paths.length>140)return paths;
  const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),len=p=>p.reduce((s,a,i)=>i?s+d(a,p[i-1]):0,0),dot=(a,b)=>a.x*b.x+a.y*b.y,sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
  const tol=Math.max(2.5,refPixels*.018),tipTol=Math.max(5,refPixels*.045),minShaft=Math.max(40,refPixels*.46);
  const lines=paths.map((v,i)=>{let p=v.p,a=p[0],b=p.at(-1),L=d(a,b);if(v.closed||p.length<2||L<minShaft*.35||len(p)>L*1.035)return null;let u={x:(b.x-a.x)/L,y:(b.y-a.y)/L};if(p.some(q=>Math.abs((q.x-a.x)*u.y-(q.y-a.y)*u.x)>tol))return null;return {i,a,b,u,L}}).filter(Boolean);
  const removed=new Set(),sources=[...paths.map((v,i)=>({v,i})),...raw.map(v=>({v,i:-1}))];
  const boundaryDistance=q=>{let best=Infinity;for(let j=0;j<outline.length;j++){let a=outline[j],b=outline[(j+1)%outline.length],u=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(q,a),u)/(dot(u,u)||1)));best=Math.min(best,d(q,{x:a.x+t*u.x,y:a.y+t*u.y}))}return best};
  for(const root of lines.slice().sort((a,b)=>b.L-a.L)){
   if(removed.has(root.i))continue;let {a,u}=root,lo=0,hi=root.L,ids=new Set([root.i]),changed=true;
   const coord=q=>dot(sub(q,a),u),off=q=>Math.abs((q.x-a.x)*u.y-(q.y-a.y)*u.x);
   while(changed){changed=false;for(const v of lines){if(ids.has(v.i)||removed.has(v.i)||off(v.a)>tol||off(v.b)>tol||Math.abs(dot(v.u,u))<.99)continue;let x=coord(v.a),y=coord(v.b),l=Math.min(x,y),h=Math.max(x,y);if(l>hi+tipTol||h<lo-tipTol)continue;ids.add(v.i);lo=Math.min(lo,l);hi=Math.max(hi,h);changed=true}}
   let L=hi-lo;if(L<minShaft)continue;
   const ends=[{x:a.x+lo*u.x,y:a.y+lo*u.y},{x:a.x+hi*u.x,y:a.y+hi*u.y}],wings=[[],[]],maxWing=Math.min(L*.22,Math.max(13,refPixels*.30));
   for(let k=0;k<2;k++){
    const tip=ends[k],dir=k? -1:1;
    for(const {v,i} of sources){if(v.closed||ids.has(i)||v.p.length<2||removed.has(i))continue;
     // Raw traces sometimes join a wing to the shaft: inspect the short
     // terminal branch as well as independent short paths.
     let ps=v.p,segments=[];if(len(ps)<=maxWing*1.5)segments.push([ps[0],ps.at(-1),i]);else if(i<0){for(let j=1;j<ps.length;j++)segments.push([ps[j-1],ps[j],-1])}
     for(let [p,q,index] of segments){if(d(q,tip)<d(p,tip))[p,q]=[q,p];let l=d(p,q);if(l<Math.max(3,tol*.9)||l>maxWing||d(p,tip)>tipTol)continue;
      let vq=sub(q,p),forward=dot(vq,u)*dir,side=vq.x*u.y-vq.y*u.x;
      if(forward< -tol*.5||forward>l*.96||Math.abs(side)<Math.max(2,l*.24)||Math.abs(side)>maxWing)continue;
      // An attached real construction reaching another contour is not a wing.
      if(boundaryDistance(q)<tol*.65&&boundaryDistance(tip)>tipTol)continue;
      if(!wings[k].some(z=>d(z.q,q)<tol))wings[k].push({q,side,index});
     }
    }
   }
   const vshape=k=>wings[k].some(v=>wings[k].some(z=>v.side*z.side<0));
   const both=wings[0].length&&wings[1].length;
   // A real long construction branch is commonly connected at one or
   // both endpoints (even if a short nearby stroke resembles an arrow).
   const attached=ends.some(q=>paths.some((v,i)=>{
    if(ids.has(i)||v.closed||v.p.length<2||len(v.p)<minShaft*.60)return false;
    for(let j=1;j<v.p.length;j++){const a=v.p[j-1],b=v.p[j],u=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(q,a),u)/(dot(u,u)||1)));if(d(q,{x:a.x+t*u.x,y:a.y+t*u.y})<tipTol*.8)return true}return false
   }));
   if(attached)continue;
   const free=ends.every(q=>boundaryDistance(q)>tol*1.2);
   const one=free&&(vshape(0)||vshape(1)||(L>refPixels*.85&&wings.some(ws=>ws.some(z=>Math.abs(z.side)>tol*1.6))));
   if(!both&&!one)continue;
   for(const i of ids)removed.add(i);
   for(const ws of wings)for(const z of ws)if(z.index>=0)removed.add(z.index);
   // Remove matching final short wing even when the useful arrow evidence
   // came from the raw trace, but preserve any longer crossing guide.
   for(let i=0;i<paths.length;i++){const v=paths[i];if(v.closed||v.p.length<2||len(v.p)>maxWing*1.5)continue;
    if(wings.some((ws,k)=>ws.some(z=>Math.min(d(v.p[0],ends[k])+d(v.p.at(-1),z.q),d(v.p.at(-1),ends[k])+d(v.p[0],z.q))<tipTol+tol)))removed.add(i);
   }
  }
  return removed.size?paths.filter((_,i)=>!removed.has(i)):paths;
 }
 // Preserve observed curve shape at guide junctions. Only correct a tiny
 // endpoint mismatch; a shallow rise after near-contact may be an essential
 // pattern feature. Do not replace it with a monotonic approach.
 function polishJunctions(outline,paths,refPixels){
  if(outline.length<4||outline.length>260||paths.length>110)return {outline,paths};
  const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),dot=(a,b)=>a.x*b.x+a.y*b.y,cross=(a,b)=>a.x*b.y-a.y*b.x,unit=a=>{const l=Math.hypot(a.x,a.y)||1;return{x:a.x/l,y:a.y/l}},add=(a,u,t)=>({x:a.x+u.x*t,y:a.y+u.y*t});
  const tol=Math.max(2.4,Math.min(8,refPixels*.022)),reach=Math.max(6,Math.min(20,refPixels*.057)),minGuide=Math.max(46,refPixels*.30);
  const lengths=paths.map(v=>v.p.reduce((s,q,i)=>i?s+D(q,v.p[i-1]):0,0));
  const guides=paths.flatMap((v,i)=>{if(v.closed||v.p.length<2)return [];const a=v.p[0],b=v.p.at(-1),L=D(a,b),u=unit(sub(b,a));if(L<minGuide||v.p.some(q=>Math.abs(cross(sub(q,a),u))>Math.max(.5,tol*.11)))return [];return [{i,a,b,u,L}]});
  const result=paths.slice();
  for(let i=0;i<result.length;i++){
   const v=result[i];if(!v.curved||v.closed||v.p.length<4||lengths[i]<minGuide)continue;
   let p=v.p;
   for(const k of [0,p.length-1]){
    const end=p[k];let best=null;
    for(const g of guides){
     if(g.i===i)continue;
     const t=dot(sub(end,g.a),g.u),J=add(g.a,g.u,t),distance=D(end,J);
     if(t<=reach||t>=g.L-reach||distance>Math.max(.18,tol*.18))continue;
     // A real lateral branch is required. Keep its endpoints and the guide
     // aligned; do not change the preceding curve controls.
     const j=result.findIndex((o,j)=>j!==i&&j!==g.i&&!o.closed&&o.p.length>=2&&lengths[j]>minGuide*.65&&[true,false].some(head=>{
      const a=head?o.p[0]:o.p.at(-1),b=head?o.p[1]:o.p.at(-2);
      return D(a,end)<Math.max(.2,tol*.19)&&Math.abs(cross(unit(sub(b,a)),g.u))>.55
     }));
     if(j<0)continue;
     if(!best||distance<best.distance)best={j,J,distance}
    }
    if(best){const o=result[best.j],l=o.p.slice(),n=D(l[0],end)<D(l.at(-1),end)?0:l.length-1;
     if(D(end,best.J)>1e-8||D(l[n],best.J)>1e-8){p=p.slice();p[k]=best.J;l[n]=best.J;result[best.j]={...o,p:l}}
    }
   }
   if(p!==v.p)result[i]={...v,p};
  }
  return {outline,paths:result};
 }
 // Recover a terminal feature that skeleton tracing shortened along a
 // transverse guide. Directional tracks are independent raster evidence.
 // No fixed sleeve template: all coordinates use the local guide frame.
 function restoreGuideRelief(outline,paths,tracks,refPixels,verify){
  if(paths.length>110||outline.length>260||!tracks?.length)return paths;
  const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),dot=(a,b)=>a.x*b.x+a.y*b.y,cross=(a,b)=>a.x*b.y-a.y*b.x,unit=a=>{const n=Math.hypot(a.x,a.y)||1;return{x:a.x/n,y:a.y/n}};
  const minGuide=Math.max(46,refPixels*.30),tol=Math.max(.8,Math.min(2,refPixels*.006)),window=Math.max(40,Math.min(160,refPixels*.48)),maxRise=Math.max(8,Math.min(20,refPixels*.065));
  const distSeg=(q,a,b)=>{const u=sub(b,a),v=sub(q,a),t=Math.max(0,Math.min(1,dot(v,u)/(dot(u,u)||1)));return Math.hypot(v.x-u.x*t,v.y-u.y*t)};
  const near=(q,p)=>{let r=Infinity;for(let i=1;i<p.length;i++)r=Math.min(r,distSeg(q,p[i-1],p[i]));return r};
  const lengths=paths.map(v=>v.p.reduce((s,q,i)=>i?s+D(q,v.p[i-1]):0,0));
  const guides=paths.flatMap((v,j)=>{if(v.closed||v.curved||v.p.length<2)return [];const a=v.p[0],b=v.p.at(-1),L=D(a,b),u=unit(sub(b,a));if(L<minGuide||v.p.some(q=>distSeg(q,a,b)>tol))return [];return [{j,a,b,L,u}]});
  const result=paths.slice(),eligible=tracks.filter(t=>t.p.length>=4&&t.support>=5&&t.insideCount>=.72&&t.nearEdge<.40);
  for(let i=0;i<paths.length;i++){
   const v=paths[i];if(!v.curved||v.closed||v.p.length<4||lengths[i]<minGuide)continue;
   let best=null;
   for(const reverse of [false,true]){
    const p=reverse?v.p.slice().reverse():v.p,J=p.at(-1);
    for(const g of guides){
     if(g.j===i||distSeg(J,g.a,g.b)>tol||D(J,g.a)<minGuide*.12||D(J,g.b)<minGuide*.12)continue;
     const lateral=paths.findIndex((o,j)=>j!==i&&j!==g.j&&!o.closed&&o.p.length>=2&&lengths[j]>=minGuide*.65&&[true,false].some(head=>{
      const a=head?o.p[0]:o.p.at(-1),b=head?o.p[1]:o.p.at(-2);return D(a,J)<tol&&Math.abs(cross(unit(sub(b,a)),g.u))>.55
     }));if(lateral<0)continue;
     const dir=dot(sub(J,p[Math.max(0,p.length-3)]),g.u)>=0?g.u:{x:-g.u.x,y:-g.u.y};
     const x=q=>dot(sub(q,J),dir),sign=Math.sign(cross(dir,sub(p[0],J)))||1,y=q=>sign*cross(dir,sub(q,J));
     let lowHeight=Infinity,hasRelief=false;
     for(let n=0;n<p.length-1;n++){const q=p[n],h=y(q);if(x(q)<=-window)continue;if(h>tol*1.1&&h-lowHeight>tol*1.2){hasRelief=true;break}if(h>=-tol&&h<tol*1.4)lowHeight=Math.min(lowHeight,h)}
     if(hasRelief)continue; // observed feature already retained
     if(!p.slice(0,-1).some(q=>x(q)>-window&&y(q)>tol*1.2))continue;
     for(const t of eligible){
      if(near(J,t.p)>maxRise*1.7)continue;
      const q=x(t.p[0])<x(t.p.at(-1))?t.p:t.p.slice().reverse();
      for(let k=2;k<q.length;k++){
       const peak=q[k],xp=x(peak),yp=y(peak);
       if(xp> -Math.max(3,tol*1.6)||xp< -Math.min(32,refPixels*.10)||yp<Math.max(2.5,tol*1.75)||yp>maxRise||D(peak,J)>maxRise*1.8)continue;
       for(let l=k-1;l>=1;l--){
        const low=q[l],xl=x(low),yl=y(low);
        if(xl< -window||xl>xp-Math.max(8,refPixels*.032)||yl< -tol||yl>tol*2||yp-yl<Math.max(2.8,tol*1.8))continue;
        if(q.slice(l,k+1).some((a,z,b)=>z&&(x(a)<=x(b[z-1])||y(a)<-tol||y(a)>maxRise)))continue;
        // At least two independent ridge samples agree with the preceding
        // construction curve, not just with the transverse guide.
        let overlap=0;for(let n=0;n<l;n++){const a=q[n];if(x(a)<xl-4&&y(a)>tol*1.5&&near(a,p)<Math.max(5.5,tol*3.2))overlap++}
        if(overlap<2)continue;
        let a=-1;for(let n=0;n<p.length-1;n++)if(x(p[n])<xl-4&&x(p[n])>xl-window*.8&&y(p[n])>tol&&near(p[n],q)<Math.max(7,tol*4))a=n;
        if(a<1||!verify(low,peak)||!verify(peak,J))continue;
        const mid=q.slice(l,k+1),newP=p.slice(0,a+1).concat(mid,J);
        if(!verify(p[a],low)||newP.some((a,n)=>n&&D(a,newP[n-1])<.05))continue;
        const score=overlap*2+yp-yl-Math.abs(yl)-D(peak,J)*.12;
        if(!best||score>best.score)best={p:reverse?newP.reverse():newP,score};
       }
      }
     }
    }
   }
   if(best)result[i]={...v,p:best.p};
  }
  return result;
 }
 // A few samples in a small neighbourhood verify that the restored
 // curve and its return to the junction are visible in the input.
 function verifyReliefStroke(a,b){
  const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);if(L<4)return false;
  const nx=-dy/L,ny=dx/L,N=Math.max(3,Math.min(28,Math.ceil(L/3))),sample=(x,y)=>{x=Math.round(x);y=Math.round(y);return x>=0&&y>=0&&x<w&&y<h?luma[y*w+x]:255};
  let count=0,sum=0;
  for(let i=1;i<=N;i++){
   const t=i/(N+1),x=a.x+dx*t,y=a.y+dy*t;let best=0;
   for(let j=-3;j<=3;j++){
    const X=x+nx*j,Y=y+ny*j,c=sample(X,Y);let s=0;
    for(const k of [2,4,6])s=Math.max(s,Math.min(sample(X-nx*k,Y-ny*k)-c,sample(X+nx*k,Y+ny*k)-c));
    best=Math.max(best,s-Math.abs(j)*.32);
   }
   count+=+(best>=Math.max(2.6,faint*.80));sum+=Math.min(16,best)
  }
  return count/N>=.66&&sum/N>=Math.max(3.5,faint);
 }
 // A guide may reach the neighbouring flank a few pixels before the real
 // three-way corner. Join to the observed corner, not vice versa. Preserve
 // all earlier junctions (including the interior raised sleeve feature).
 function joinExteriorGuide(outline,paths,refPixels,verify){
  if(outline.length<4||outline.length>450||paths.length>110)return paths;
  const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),dot=(a,b)=>a.x*b.x+a.y*b.y,unit=p=>{const L=Math.hypot(p.x,p.y)||1;return{x:p.x/L,y:p.y/L}},clamp=(t)=>Math.max(0,Math.min(1,t));
  const near=(q,a,b)=>{const d=sub(b,a),t=clamp(dot(sub(q,a),d)/(dot(d,d)||1));return {d:D(q,{x:a.x+d.x*t,y:a.y+d.y*t}),t}};
  const tol=Math.max(.5,Math.min(1.5,refPixels*.005)),R=Math.max(7,Math.min(19,refPixels*.065)),minGuide=Math.max(75,refPixels*.45);
  const inside=q=>{let yes=false;for(let i=0,j=outline.length-1;i<outline.length;j=i++){const a=outline[i],b=outline[j];if((a.y>q.y)!==(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x)yes=!yes}return yes};
  return paths.map((v,i)=>{
   if(v.closed||v.curved||v.p.length<2)return v;
   let p=v.p.slice(),A=p[0],B=p.at(-1),L=D(A,B);
   if(L<minGuide||p.some(q=>near(q,A,B).d>tol))return v;
   for(const reverse of [false,true]){
    let q=reverse?p.slice().reverse():p.slice(),end=q.at(-1),axis=unit(sub(end,q[0]));
    if(!outline.some((a,j)=>near(end,a,outline[(j+1)%outline.length]).d<=tol))continue;
    let best=null;
    for(let k=0;k<outline.length;k++){
     const c=outline[k],d=D(c,end);if(d<.1||d>R||dot(sub(c,end),axis)<-tol)continue;
     // Read the tangent over a few samples on each side; fairing may
     // have inserted intermediate samples along the cap.
     let a=outline[(k+outline.length-1)%outline.length],b=outline[(k+1)%outline.length];
     for(let z=2;z<Math.min(8,outline.length/2)&&D(a,c)<R*1.25;z++)a=outline[(k+outline.length-z)%outline.length];
     for(let z=2;z<Math.min(8,outline.length/2)&&D(b,c)<R*1.25;z++)b=outline[(k+z)%outline.length];
     if(Math.min(D(a,c),D(b,c))<R*.85||dot(unit(sub(c,a)),unit(sub(b,c)))>.90)continue;
     let anchor=q[q.length-2],along=dot(sub(end,anchor),axis);
     for(let j=0;j<paths.length;j++)if(j!==i)for(const h of [paths[j].p[0],paths[j].p.at(-1)]){
       if(!h)continue;const projection=near(h,q[0],end),s=dot(sub(end,h),axis);
       if(projection.d<=tol*.25&&s>Math.max(35,R*2.3)&&s<along){anchor=h;along=s}
     }
     if(along<R*2.3||dot(unit(sub(c,anchor)),axis)<.984||!verify(anchor,c))continue;
     let safe=true;
     for(let t=.05;t<1;t+=.1){const u={x:anchor.x+(c.x-anchor.x)*t,y:anchor.y+(c.y-anchor.y)*t};if(!inside(u)&&!outline.some((a,j)=>near(u,a,outline[(j+1)%outline.length]).d<.3)){safe=false;break}}
     if(!safe)continue;
     if(!best||d<best.d)best={c,anchor,d};
    }
    if(best){const a=best.anchor,keep=q.filter((x,k)=>k<q.length-1&&dot(sub(x,a),axis)<-1e-5);keep.push(a,best.c);p=reverse?keep.reverse():keep}
   }
   return p.length>=2?{...v,p}:v;
  })
 }
 // Short ruler-drawn links between two construction junctions must not
 // be turned into a smooth bow. A short angled end can be real geometry.
 function keepRulerJunctions(paths,refPixels,verify){
  const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),u=(a,b)=>{const L=D(a,b)||1;return{x:(b.x-a.x)/L,y:(b.y-a.y)/L}},dot=(a,b)=>a.x*b.x+a.y*b.y;
  const tol=Math.max(.6,refPixels*.012),min=Math.max(12,refPixels*.045);
  return paths.map((v,i)=>{
   if(!v.curved||v.closed||v.p.length!==3)return v;
   let [a,b,c]=v.p,A=D(a,b),B=D(b,c);
   if(Math.max(A,B)<refPixels*.14||Math.min(A,B)>refPixels*.11||Math.min(A,B)<min*.36||Math.max(A,B)<Math.min(A,B)*2.7||dot(u(a,b),u(b,c))>.988)return v;
   const join=paths.find(o=>o!==v&&!o.closed&&o.p.length>=2&&D(o.p[0],o.p.at(-1))>refPixels*.23&&[o.p[0],o.p.at(-1)].some(q=>D(q,b)<tol));
   if(!join)return v;
   const q=D(join.p[0],b)<D(join.p.at(-1),b)?join.p[0]:join.p.at(-1);
   if(!verify(a,q)||!verify(q,c))return v;
   return {...v,p:[a,q,c],curved:false};
  })
 }
 // Fair curves as if they had been drawn with a pattern ruler. Work on
 // the calibrated trace topology, not on raw pixel stairs. Corners,
 // small notches, line endpoints and real intersections are constraints,
 // never disposable control points. Straight paths are left unchanged.
 function fairDraftedCurves(outline,paths,refPixels){
  const total=outline.length+paths.reduce((s,v)=>s+v.p.length,0);
  if(outline.length<4||outline.length>260||paths.length>110||total>1600)return {outline,paths};
  const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),dot=(a,b)=>a.x*b.x+a.y*b.y,cross=(a,b)=>a.x*b.y-a.y*b.x,clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const along=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}),distSeg=(q,a,b)=>{const u=sub(b,a),t=clamp(dot(sub(q,a),u)/(dot(u,u)||1),0,1);return D(q,along(a,b,t))};
  const nearest=(q,p,closed=false)=>{let d=Infinity;for(let i=1;i<p.length;i++)d=Math.min(d,distSeg(q,p[i-1],p[i]));if(closed)d=Math.min(d,distSeg(q,p.at(-1),p[0]));return d};
  const pointIn=(p,q)=>{let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.y>q.y)!==(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x)inside=!inside}return inside};
  const vertices=[{p:outline,closed:true,curved:true},...paths],eps=1e-5,tolerance=Math.max(1.7,Math.min(4.6,refPixels*.016)),small=Math.max(6,Math.min(21,refPixels*.073));
  // One sweep finds and shares every existing intersection. Later fits
  // pass through exactly these coordinates; no repeated pixel processing.
  const nodes=vertices.map((v,j)=>v.p.map((q,i)=>({q,fixed:!v.closed&&(i===0||i===v.p.length-1),corner:!v.closed&&(i===0||i===v.p.length-1)}))),cuts=vertices.map(v=>v.p.map(()=>[])),segs=[];
  for(let j=0;j<vertices.length;j++){
   const v=vertices[j],p=v.p,N=p.length;if(N<2)continue;
   for(let i=0;i<N-(v.closed?0:1);i++){const a=p[i],b=p[(i+1)%N];if(D(a,b)>eps)segs.push({j,i,a,b,x:Math.min(a.x,b.x),X:Math.max(a.x,b.x),y:Math.min(a.y,b.y),Y:Math.max(a.y,b.y)})}
   if(!v.curved&&j!==0)continue;
   for(let i=v.closed?0:1;i<N-(v.closed?0:1);i++){
    const a=p[(i+N-1)%N],b=p[i],c=p[(i+1)%N],u=sub(b,a),z=sub(c,b),A=D(a,b),B=D(b,c);if(Math.min(A,B)<.4)continue;
    const turn=dot(u,z)/(A*B);
    if(turn<.815){nodes[j][i].fixed=nodes[j][i].corner=true;
     // Retain both vertices of a tiny intentional feature, however close
     // they are to a correctly connected transverse guide.
     if(A<small)nodes[j][(i+N-1)%N].fixed=nodes[j][(i+N-1)%N].corner=true;
     if(B<small)nodes[j][(i+1)%N].fixed=nodes[j][(i+1)%N].corner=true;
    }
   }
  }
  if(segs.length>1700)return {outline,paths};
  const intersections=[];
  segs.sort((a,b)=>a.x-b.x);
  function mark(s,t,q){const N=nodes[s.j].length;
   if(t<=eps||D(s.a,q)<.04){nodes[s.j][s.i].fixed=true;return}
   if(t>=1-eps||D(s.b,q)<.04){nodes[s.j][(s.i+1)%N].fixed=true;return}
   const a=cuts[s.j][s.i];if(!a.some(v=>D(v.q,q)<eps))a.push({t,q,fixed:true,corner:false})
  }
  for(let i=0;i<segs.length;i++){const a=segs[i],u=sub(a.b,a.a);
   for(let j=i+1;j<segs.length&&segs[j].x<=a.X+eps;j++){
    const b=segs[j];if(a.j===b.j||a.y>b.Y+eps||b.y>a.Y+eps)continue;
    const v=sub(b.b,b.a),den=cross(u,v);if(Math.abs(den)<1e-8)continue;
    const r=sub(b.a,a.a),t=cross(r,v)/den,f=cross(r,u)/den;if(t< -eps||t>1+eps||f< -eps||f>1+eps)continue;
    const q=t<eps?a.a:t>1-eps?a.b:f<eps?b.a:f>1-eps?b.b:along(a.a,a.b,t);
    mark(a,t,q);mark(b,f,q);intersections.push({a:a.j,b:b.j,q});
   }
  }
  // Protect a shallow terminal drafting feature: the curve approaches a
  // transverse guide, rises again on the same side, and joins it at the
  // lateral endpoint. The nearby low point, crest and return are real
  // geometry already recovered from the photograph, not expendable noise.
  const guideTol=Math.max(.5,tolerance*.24),featureSpan=Math.max(28,Math.min(160,refPixels*.52));
  const guideLines=vertices.flatMap((v,j)=>{if(j===0||v.closed||v.curved||v.p.length<2)return [];const a=v.p[0],b=v.p.at(-1),L=D(a,b);if(L<Math.max(46,refPixels*.30)||v.p.some(q=>distSeg(q,a,b)>guideTol))return [];return [{j,a,b,L,u:{x:(b.x-a.x)/L,y:(b.y-a.y)/L}}]});
  for(let j=1;j<vertices.length;j++){
   const v=vertices[j],p=v.p,N=p.length;if(!v.curved||v.closed||N<5)continue;
   for(const reverse of [false,true]){
    const index=k=>reverse?N-1-k:k,end=p[index(N-1)];
    for(const g of guideLines){
     if(g.j===j||distSeg(end,g.a,g.b)>guideTol)continue;
     const side=q=>cross(g.u,sub(q,g.a)),t=q=>dot(g.u,sub(q,end));
     let k=N-2,sign=0;
     for(;k>=0;k--){if(Math.abs(t(p[index(k)]))>featureSpan)break;if(Math.abs(side(p[index(k)]))>tolerance*1.4){sign=Math.sign(side(p[index(k)]));break}}
     if(!sign)continue;
     // Start from the endpoint, find an authentic raised/lowered crest
     // and the preceding near-contact. Preserve the full terminal span.
     for(let peak=N-2;peak>k;peak--){
      const h=sign*side(p[index(peak)]);if(h<Math.max(1.1,tolerance*.32))continue;
      for(let low=peak-1;low>k;low--){
       const l=sign*side(p[index(low)]);if(l< -guideTol||l>guideTol*2||h-l<Math.max(1.1,tolerance*.32))continue;
       if(D(p[index(low)],p[index(peak)])<Math.max(4,tolerance*1.5)||D(p[index(peak)],end)<Math.max(3,tolerance))continue;
       for(let z=low;z<N;z++)nodes[j][index(z)].fixed=nodes[j][index(z)].corner=true;
       peak=k;break
      }
     }
    }
   }
  }
  // A guide meeting a pre-existing moderate-angle vertex (e.g. the
  // fold/hem corner) is also a real construction detail. Do not round it
  // into the adjacent side just because the acute notch is farther away.
  for(let j=0;j<nodes.length;j++){
   const v=vertices[j],p=v.p,N=p.length;if(!v.curved||N<3)continue;
   for(let i=v.closed?0:1;i<N-(v.closed?0:1);i++){
    if(!nodes[j][i].fixed||nodes[j][i].corner)continue;
    const a=p[(i+N-1)%N],b=p[i],c=p[(i+1)%N],u=sub(b,a),z=sub(c,b),A=D(a,b),B=D(b,c);
    if(Math.min(A,B)>small*1.15&&dot(u,z)/(A*B)<.965)nodes[j][i].corner=true
   }
  }
  const entries=nodes.map((arr,j)=>{
   const v=vertices[j],p=[];
   for(let i=0;i<arr.length;i++){p.push(arr[i]);for(const q of cuts[j][i].sort((a,b)=>a.t-b.t))if(D(p.at(-1).q,q.q)>eps&&D(q.q,arr[(i+1)%arr.length].q)>eps)p.push(q)}
   // A nearby junction and a real corner delimit a protected small
   // feature. Its original line/edge remains exactly in place.
   for(let k=0;k<p.length-(v.closed?0:1);k++){const a=p[k],b=p[(k+1)%p.length];if(a.fixed&&b.fixed&&(a.corner||b.corner)&&D(a.q,b.q)<small){a.corner=b.corner=true}}
   return p
  });
  function basis(t,n){let p=[1];if(n>0)p.push(t);for(let k=2;k<=n;k++)p.push(2*t*p[k-1]-p[k-2]);return p}
  // Small regularized least-squares system with exact interpolation
  // constraints; pivoting avoids instability on nearly coincident nodes.
  function solve(M,B){const n=M.length,A=M.map((r,i)=>r.concat(B[i]));
   for(let k=0;k<n;k++){let q=k;for(let i=k+1;i<n;i++)if(Math.abs(A[i][k])>Math.abs(A[q][k]))q=i;
    if(Math.abs(A[q][k])<1e-10)return null;[A[q],A[k]]=[A[k],A[q]];const d=A[k][k];for(let j=k;j<n+2;j++)A[k][j]/=d;
    for(let i=0;i<n;i++){if(i===k)continue;const f=A[i][k];if(Math.abs(f)<1e-14)continue;for(let j=k;j<n+2;j++)A[i][j]-=f*A[k][j]}
   }return A.map(r=>[r[n],r[n+1]])
  }
  function fitRun(run,closedBoundary=false){
   const orig=run.map(n=>n.q),n=orig.length;if(n<3)return orig;
   const at=[0];for(let j=1;j<n;j++)at.push(at[j-1]+D(orig[j-1],orig[j]));const L=at.at(-1);
   if(L<Math.max(17,small*1.5)||D(orig[0],orig.at(-1))<L*.19)return orig;
   let deviation=0;for(const p of orig)deviation=Math.max(deviation,distSeg(p,orig[0],orig.at(-1)));
   if(deviation<Math.max(.45,tolerance*.20))return orig;
   const anchor=run.map((v,i)=>v.fixed||i===0||i===n-1?i:-1).filter(i=>i>=0),origin=orig[0];
   if(anchor.length>7||n===anchor.length)return orig;
   const ts=at.map(x=>2*x/L-1),weights=at.map((t,i)=>Math.max(.12,((at[Math.min(n-1,i+1)]-at[Math.max(0,i-1)])/2)/L*n));
   let fit=null;
   for(let d=Math.max(2,anchor.length-1);d<=Math.min(7,n-1);d++){
    const size=d+1,m=size+anchor.length,M=Array.from({length:m},()=>Array(m).fill(0)),B=Array.from({length:m},()=>[0,0]);
    const bs=ts.map(t=>basis(t,d));
    for(let j=0;j<n;j++){const u=bs[j],w=weights[j],p=sub(orig[j],origin);for(let k=0;k<size;k++){B[k][0]+=w*u[k]*p.x;B[k][1]+=w*u[k]*p.y;for(let l=0;l<size;l++)M[k][l]+=w*u[k]*u[l]}}
    // Prefer the lowest-degree fair curve and damp small high-frequency
    // oscillations. The hard anchors remain exact.
    for(let k=2;k<size;k++)M[k][k]+=n*.00007*k*k*k*k;
    anchor.forEach((j,l)=>{const p=sub(orig[j],origin),u=bs[j],k=size+l;B[k]=[p.x,p.y];for(let i=0;i<size;i++)M[i][k]=M[k][i]=u[i]});
    const c=solve(M,B);if(!c)continue;
    const evalAt=t=>{const b=basis(t,d);let x=origin.x,y=origin.y;for(let i=0;i<size;i++){x+=b[i]*c[i][0];y+=b[i]*c[i][1]}return{x,y}};
    let max=0,rms=0;for(let j=0;j<n;j++){const e=D(evalAt(ts[j]),orig[j]);max=Math.max(max,e);rms+=e*e}
    if(max>tolerance*1.10||Math.sqrt(rms/n)>tolerance*.70)continue;
    const sample=[];
    // Adaptive sampled outline stays an ordinary editable CAD polygon;
    // an internal curve keeps a modest number of evenly spaced controls.
    for(let k=1;k<anchor.length;k++){
     const ia=anchor[k-1],ib=anchor[k],a=ts[ia],b=ts[ib],span=at[ib]-at[ia];
     const count=Math.max(1,Math.min(48,Math.ceil(span/Math.max(14,Math.min(closedBoundary?22:39,refPixels*(closedBoundary?.075:.135))))));
     if(k===1)sample.push(orig[ia]);
     for(let j=1;j<count;j++)sample.push(evalAt(a+(b-a)*j/count));
     sample.push(orig[ib]);
    }
    if(sample.length>150||sample.length<3||sample.some((q,j)=>j&&D(q,sample[j-1])<.05))continue;
    // Fit cannot overshoot a visibly different stroke or erase a bend.
    // Sampling both directions bounds the change to the original trace.
    if(sample.some(q=>nearest(q,orig)>tolerance*1.60)||orig.some(q=>nearest(q,sample)>tolerance*1.30))continue;
    let back=false;
    for(let j=1;j<sample.length-1;j++){const u=sub(sample[j],sample[j-1]),v=sub(sample[j+1],sample[j]);if(dot(u,v)<-.15*D(sample[j],sample[j-1])*D(sample[j+1],sample[j])){back=true;break}}
    if(back)continue;fit=sample;break
   }
   return fit||orig;
  }
  const oldPaths=entries.map(a=>a.map(n=>n.q));
  let result=oldPaths.map(p=>p.slice());
  function sameTopology(a,b,j){
   // Any new crossing must be an original exact junction, not a result
   // of moving a smooth span onto another curve.
   for(let i=0;i<result.length;i++){if(i===j||result[i].length<2)continue;const o=result[i],closed=vertices[i].closed;
    for(let k=0;k<b.length-(vertices[j].closed?0:1);k++){const p=b[k],q=b[(k+1)%b.length],u=sub(q,p);
     for(let h=0;h<o.length-(closed?0:1);h++){const c=o[h],d=o[(h+1)%o.length];
      if(Math.max(p.x,q.x)<Math.min(c.x,d.x)-eps||Math.min(p.x,q.x)>Math.max(c.x,d.x)+eps||Math.max(p.y,q.y)<Math.min(c.y,d.y)-eps||Math.min(p.y,q.y)>Math.max(c.y,d.y)+eps)continue;
      const v=sub(d,c),den=cross(u,v);if(Math.abs(den)<1e-8)continue;const s=sub(c,p),t=cross(s,v)/den,f=cross(s,u)/den;
      if(t< -eps||t>1+eps||f< -eps||f>1+eps)continue;
      const z=along(p,q,t);if(!intersections.some(x=>((x.a===j&&x.b===i)||(x.a===i&&x.b===j))&&D(z,x.q)<.15))return false
     }
    }
   }return true
  }
  function validOutline(p){if(p.length<3||p.length>1000)return false;
   const area=q=>Math.abs(q.reduce((s,b,i)=>{const a=q[(i+q.length-1)%q.length];return s+cross(a,b)},0))/2;
   if(Math.abs(area(p)-area(oldPaths[0]))>Math.max(2,area(oldPaths[0])*.0035))return false;
   for(let j=1;j<result.length;j++)for(const q of result[j])if(!pointIn(p,q)&&nearest(q,p,true)>.12&&(pointIn(oldPaths[0],q)||nearest(q,oldPaths[0],true)<.12))return false;
   // Simple polygon test. Most pairs are skipped by their bounding box.
   for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],u=sub(b,a);if(D(a,b)<.02)return false;for(let j=i+2;j<p.length;j++){
    if(i===0&&j===p.length-1)continue;const c=p[j],d=p[(j+1)%p.length];if(Math.max(a.x,b.x)<Math.min(c.x,d.x)||Math.min(a.x,b.x)>Math.max(c.x,d.x)||Math.max(a.y,b.y)<Math.min(c.y,d.y)||Math.min(a.y,b.y)>Math.max(c.y,d.y))continue;const v=sub(d,c),den=cross(u,v);if(Math.abs(den)<1e-8)continue;const r=sub(c,a),t=cross(r,v)/den,f=cross(r,u)/den;if(t>eps&&t<1-eps&&f>eps&&f<1-eps)return false
   }}return true
  }
  // Most original corners and endpoints are retained; fit each smooth
  // run independently, while fixed intersection vertices inside it are
  // interpolated continuously. Work only on traced curves.
  for(let j=0;j<entries.length;j++){
   const v=vertices[j],e=entries[j];if(!v.curved||e.length<3||e.length>260)continue;
   let a=e;
   if(v.closed){const i=e.findIndex(q=>q.corner);if(i<0)continue;a=e.slice(i).concat(e.slice(0,i),e[i])}
   for(let start=0;start<a.length-1;){
    let end=start+1;while(end<a.length-1&&!a[end].corner)end++;
    const run=a.slice(start,end+1),replacement=fitRun(run,j===0),original=run.map(q=>q.q);
    if(replacement.length!==original.length||replacement.some((q,i)=>D(q,original[i])>eps)){
     // Replace this exact run in the current path; earlier accepted runs
     // never move their bounding corner coordinates.
     const old=result[j],first=old.findIndex(q=>D(q,original[0])<eps),last=old.findIndex(q=>D(q,original.at(-1))<eps);
     if(first>=0&&last>=0&&first!==last){
      let candidate;if(first<last)candidate=old.slice(0,first).concat(replacement,old.slice(last+1));else if(v.closed)candidate=replacement.concat(old.slice(last+1,first));
      if(candidate&&candidate.length<=450&&sameTopology(old,candidate,j)&&(j!==0?candidate.every(q=>pointIn(result[0],q)||nearest(q,result[0],true)<.13):validOutline(candidate)))result[j]=candidate
     }
    }
    start=end;
   }
  }
  return {outline:result[0],paths:paths.map((v,i)=>v.curved&&v.p.length>2?{...v,p:result[i+1]}:v)};
 }
 const rawVectors=vectors;
 if(kind==='drawn'&&vectors.length<=110&&totalPoints<=2800){vectors=cleanDrawnPaths(vectors,tracks)}else if(kind==='drawn')limited=true;
 vectors=stripGrainlines(vectors,rawVectors);
 if(kind==='drawn'){const polished=polishJunctions(outline,vectors,refPixels);outline=polished.outline;vectors=restoreGuideRelief(outline,polished.paths,tracks,refPixels,verifyReliefStroke);vectors=keepRulerJunctions(vectors,refPixels,verifyReliefStroke);const fair=fairDraftedCurves(outline,vectors,refPixels);outline=fair.outline;vectors=joinExteriorGuide(outline,fair.paths,refPixels,verifyReliefStroke);}
 return {reason:'ok',kind,outline,paths:vectors,enhanced,limited,inkCount,strokeInset,excludedLabels,annotationRegions};
}
`;
