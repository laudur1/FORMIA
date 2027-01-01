// Geometry-only changes. Source coordinates are never garment-specific.
// Standalone functions are injected into the existing raster workers.
export function digital64ColorCard(data,w,h,roi=false){
 if(Math.max(w,h)>820){const k=820/Math.max(w,h),W=Math.round(w*k),H=Math.round(h*k),a=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=(Math.min(h-1,Math.floor((y+.5)*h/H))*w+Math.min(w-1,Math.floor((x+.5)*w/W)))*4,i=(y*W+x)*4;a[i]=data[j];a[i+1]=data[j+1];a[i+2]=data[j+2];a[i+3]=255}return digital64ColorCard(a,W,H,roi).map(v=>({...v,p:v.p.map(p=>({x:p.x*w/W,y:p.y*h/H})),area:v.area*w*h/(W*H)}))}
 const n=w*h,channels=[new Float32Array(n),new Float32Array(n),new Float32Array(n)];
 for(let i=0;i<n;i++){let r=data[4*i],g=data[4*i+1],b=data[4*i+2],m=Math.max(55,(r+g+b)/3);channels[0][i]=(g-b)/m;channels[1][i]=(r-b)/m;channels[2][i]=(r-g)/m}
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x),len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),area=q=>Math.abs(q.reduce((v,p,i)=>v+p.x*q[(i+1)%q.length].y-p.y*q[(i+1)%q.length].x,0))/2;
 function hull(points){points.sort((a,b)=>a.x-b.x||a.y-b.y);let l=[],r=[];for(let p of points){while(l.length>1&&cross(l.at(-2),l.at(-1),p)<=0)l.pop();l.push(p)}for(let i=points.length-1;i>=0;i--){let p=points[i];while(r.length>1&&cross(r.at(-2),r.at(-1),p)<=0)r.pop();r.push(p)}return l.slice(0,-1).concat(r.slice(0,-1))}
 const candidates=[],seen=new Uint8Array(n),queue=new Int32Array(n),levels=[.027,.045,.063,.085,.11,.16,.24];
 for(let ch=0;ch<3;ch++)for(let sign of [1,-1])for(let level of levels){
  const v=channels[ch];seen.fill(0);
  for(let seed=0;seed<n;seed++){
   if(seen[seed]||v[seed]*sign<level)continue;
   let head=0,tail=1,minX=w,minY=h,maxX=0,maxY=0;seen[seed]=1;queue[0]=seed;
   function add(j){if(!seen[j]&&v[j]*sign>=level){seen[j]=1;queue[tail++]=j}}
   while(head<tail){let i=queue[head++],y=(i/w)|0,x=i%w;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);if(x>0)add(i-1);if(x<w-1)add(i+1);if(y>0)add(i-w);if(y<h-1)add(i+w)}
   let W=maxX-minX+1,H=maxY-minY+1;if(tail<n*(roi?.012:.001)||tail>n*(roi?.85:.35)||W<15||H<15||W/H<.6||W/H>1.65||tail/(W*H)<.55||minX<2||maxX>w-3||minY<2||maxY>h-3)continue;
   let l=new Int32Array(H).fill(w),r=new Int32Array(H).fill(-1),t=new Int32Array(W).fill(h),b=new Int32Array(W).fill(-1);
   for(let k=0;k<tail;k++){let i=queue[k],y=(i/w)|0,x=i%w,yy=y-minY,xx=x-minX;l[yy]=Math.min(l[yy],x);r[yy]=Math.max(r[yy],x);t[xx]=Math.min(t[xx],y);b[xx]=Math.max(b[xx],y)}
   let pts=[];for(let i=0;i<H;i++)if(r[i]>=0)pts.push({x:l[i],y:minY+i},{x:r[i],y:minY+i});for(let i=0;i<W;i++)if(b[i]>=0)pts.push({x:minX+i,y:t[i]},{x:minX+i,y:b[i]});
   let q=hull(pts),A=area(q);if(q.length<4||tail/A<.70)continue;while(q.length>4){let k=0,m=Infinity;for(let i=0;i<q.length;i++){let z=Math.abs(cross(q[(i+q.length-1)%q.length],q[i],q[(i+1)%q.length]));if(z<m){m=z;k=i}}q.splice(k,1)}
   const Aq=area(q);if(Aq/A<.90)continue;
   let sides=q.map((p,i)=>len(p,q[(i+1)%4]));if(Math.max(...sides)/Math.min(...sides)>1.55)continue;
   let angle=Math.max(...q.map((p,i)=>{let a=q[(i+3)%4],b=q[(i+1)%4];return Math.abs((a.x-p.x)*(b.x-p.x)+(a.y-p.y)*(b.y-p.y))/(len(a,p)*len(b,p))}));if(angle>.5)continue;
   let fits=q.map((p,i)=>{let b=q[(i+1)%4],dx=b.x-p.x,dy=b.y-p.y,L=Math.hypot(dx,dy),near=pts.filter(k=>{let t=((k.x-p.x)*dx+(k.y-p.y)*dy)/(L*L);return t>.12&&t<.88&&Math.abs(cross(p,b,k))/L<Math.max(3,L*.025)});if(near.length<10)return null;let x=near.reduce((s,p)=>s+p.x,0)/near.length,y=near.reduce((s,p)=>s+p.y,0)/near.length,aa=0,ab=0,bb=0;for(let p of near){aa+=(p.x-x)**2;bb+=(p.y-y)**2;ab+=(p.x-x)*(p.y-y)}let theta=.5*Math.atan2(2*ab,aa-bb),vx=Math.cos(theta),vy=Math.sin(theta);return{x,y,vx,vy}});
   if(fits.every(Boolean))q=q.map((p,i)=>{let a=fits[(i+3)%4],b=fits[i],d=a.vx*b.vy-a.vy*b.vx;if(Math.abs(d)<.3)return p;let t=((b.x-a.x)*b.vy-(b.y-a.y)*b.vx)/d;return{x:a.x+t*a.vx,y:a.y+t*a.vy}});
   const center={x:q.reduce((a,p)=>a+p.x,0)/4,y:q.reduce((a,p)=>a+p.y,0)/4},k0=q.reduce((a,p,i)=>p.x+p.y<q[a].x+q[a].y?i:a,0);q=q.slice(k0).concat(q.slice(0,k0));
   let strengths=q.map((p,i)=>{let b=q[(i+1)%4],dx=b.x-p.x,dy=b.y-p.y,L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L,dir=((center.x-p.x)*nx+(center.y-p.y)*ny)>0?1:-1,dist=Math.max(3,L*.04),good=0,sum=0,n=0;
    const at=(x,y)=>v[Math.round(y)*w+Math.round(x)];for(let t=.15;t<.86;t+=.05){let x=p.x+dx*t,y=p.y+dy*t,d=sign*(at(x+nx*dir*dist,y+ny*dir*dist)-at(x-nx*dir*dist,y-ny*dir*dist));if(!Number.isFinite(d))continue;n++;if(d>.012)good++;sum+=d}return{support:good/n,contrast:sum/n}});
   if(strengths.some(e=>e.support<.67||e.contrast<.015))continue;
   let score=(2*Math.min(...strengths.map(e=>e.support))+Math.min(1,tail/A)+Aq/A-angle+Math.min(.3,5*strengths.reduce((s,e)=>s+e.contrast,0)/4))/4.3;
   candidates.push({p:q,score,area:area(q),center,material64:true});
  }
 }
 candidates.sort((a,b)=>b.score-a.score);let result=[];for(let c of candidates)if(!result.some(k=>len(k.center,c.center)<Math.sqrt(c.area)*.35))result.push(c);
 return result.slice(0,8).map(({center,...c})=>c);
}
// Fit the physical edge before the exterior cast shadow. Strong inliers on
// all four sides are required; no inferred square dimensions or fill colour.
export function digital64RefineCard(data,w,h,fit){
 if(!fit?.material64||fit.p?.length!==4)return null;
 const q=fit.p,ctr={x:q.reduce((s,p)=>s+p.x,0)/4,y:q.reduce((s,p)=>s+p.y,0)/4},S=Math.min(...q.map((p,i)=>Math.hypot(p.x-q[(i+1)%4].x,p.y-q[(i+1)%4].y))),R=Math.min(34,Math.max(9,Math.round(S*.10)));
 const pix=(x,y)=>{x=Math.round(x);y=Math.round(y);if(x<0||x>=w||y<0||y>=h)return null;let i=(y*w+x)*4;return [data[i],data[i+1],data[i+2]]};
 function line(points){let x=points.reduce((s,p)=>s+p.x,0)/points.length,y=points.reduce((s,p)=>s+p.y,0)/points.length,A=0,B=0,C=0;for(let p of points){A+=(p.x-x)**2;B+=(p.x-x)*(p.y-y);C+=(p.y-y)**2}let angle=.5*Math.atan2(2*B,A-C);return{x,y,vx:Math.cos(angle),vy:Math.sin(angle)}}
 let lines=q.map((p,i)=>{let b=q[(i+1)%4],dx=b.x-p.x,dy=b.y-p.y,L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L,nx=-uy,ny=ux;if((ctr.x-p.x)*nx+(ctr.y-p.y)*ny<0){nx=-nx;ny=-ny}
  let points=[];for(let t=.12;t<.89;t+=.024){let x=p.x+dx*t,y=p.y+dy*t;
   function strength(s){let acc=0,count=0;for(let j=-2;j<=2;j++){let xx=x+ux*j,yy=y+uy*j,a=pix(xx+nx*(s-1.5),yy+ny*(s-1.5)),b=pix(xx+nx*(s+1.5),yy+ny*(s+1.5));if(!a||!b)continue;acc+=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);count++}return count?acc/count:0}
   const values=Array.from({length:2*R+3},(_,j)=>strength(j-R-1));let peaks=[];for(let k=1;k<values.length-1;k++)if(values[k]>=values[k-1]&&values[k]>=values[k+1])peaks.push({s:k-R-1,v:values[k]});
   let max=Math.max(0,...peaks.map(p=>p.v)),cand=peaks.filter(p=>p.v>Math.max(8,max*.59)).sort((a,b)=>b.s-a.s)[0];if(cand)points.push({x:x+nx*cand.s,y:y+ny*cand.s});
  }
  let inliers=[];for(let a=0;a<points.length;a++)for(let b=a+1;b<points.length;b++){let p=points[a],v=points[b],D=Math.hypot(p.x-v.x,p.y-v.y);if(D<L*.25)continue;let s=points.filter(k=>Math.abs((v.x-p.x)*(k.y-p.y)-(v.y-p.y)*(k.x-p.x))/D<Math.max(1.6,S*.006));if(s.length>inliers.length)inliers=s}
  if(inliers.length<23||Math.hypot(inliers.at(-1).x-inliers[0].x,inliers.at(-1).y-inliers[0].y)<L*.48)return null;
  let f=line(inliers);return {...f,support:inliers.length/33,error:Math.sqrt(inliers.reduce((s,p)=>s+((p.x-f.x)*f.vy-(p.y-f.y)*f.vx)**2,0)/inliers.length)};
 });
 if(lines.some(l=>!l))return null;
 let p=q.map((p,i)=>{let a=lines[(i+3)%4],b=lines[i],d=a.vx*b.vy-a.vy*b.vx;if(Math.abs(d)<.45)return null;let t=((b.x-a.x)*b.vy-(b.y-a.y)*b.vx)/d;return{x:a.x+t*a.vx,y:a.y+t*a.vy}});
 if(p.some((v,i)=>!v||Math.hypot(v.x-q[i].x,v.y-q[i].y)>R*1.4))return null;
 return {...fit,p,support:Math.min(...lines.map(l=>l.support)),errorPx:Math.max(1,...lines.map(l=>l.error)),nativeCard64:true};
}
// Closed contour junction: stable ruler axis has priority. A nearby corner
// with two independent contour directions may be projected onto that axis;
// never bend the ruler path to meet an inaccurate raster vertex.
export function digital64RulerJunctions(outline,paths,refPixels,verify){
 if(outline.length<4||outline.length>1600||paths.length>180)return {outline,paths};
 const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),dot=(a,b)=>a.x*b.x+a.y*b.y,cross=(a,b)=>a.x*b.y-a.y*b.x,unit=v=>{let L=Math.hypot(v.x,v.y)||1;return{x:v.x/L,y:v.y/L}},add=(a,u,t)=>({x:a.x+u.x*t,y:a.y+u.y*t});
 const R=Math.max(5,Math.min(14,refPixels*.065)),tol=Math.max(1.1,Math.min(3,refPixels*.012)),min=Math.max(40,refPixels*.28),o=outline.slice(),out=paths.slice();
 function nearest(q,a,b){let u=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(q,a),u)/(dot(u,u)||1)));return D(q,add(a,u,t))}
 for(let i=0;i<out.length;i++){const v=out[i];if(v.closed||v.curved||v.p.length<2)continue;let p=v.p.slice(),A=p[0],B=p.at(-1),L=D(A,B);if(L<min||p.some(a=>Math.abs(cross(sub(a,A),unit(sub(B,A))))>tol))continue;
  // The longest observed central span, not the terminal approximation,
  // defines the axis. A line with an actual bend is left unchanged.
  let axis=unit(sub(B,A)),bestL=0,anchor=A;
  for(let k=1;k<p.length;k++){let d=D(p[k-1],p[k]);if(d>bestL){bestL=d;axis=unit(sub(p[k],p[k-1]));anchor=p[k-1]}}
  if(bestL<L*.48||p.some(q=>Math.abs(cross(sub(q,anchor),axis))>tol*1.8))continue;
  const project=q=>add(anchor,axis,dot(sub(q,anchor),axis));
  for(const rev of [false,true]){let q=rev?p.slice().reverse():p.slice(),end=q.at(-1),dir=unit(sub(end,q[0]));
   if(!o.some((a,k)=>nearest(end,a,o[(k+1)%o.length])<=R*.40))continue;
   let candidate=null;for(let k=0;k<o.length;k++){const c=o[k],distance=D(c,end),J=project(c);if(distance>R||D(c,J)>R*.70||dot(sub(c,end),dir)<-R*.4)continue;
    let a=o[(k+o.length-1)%o.length],b=o[(k+1)%o.length];for(let j=2;j<Math.min(12,o.length/2)&&D(a,c)<R;j++)a=o[(k+o.length-j)%o.length];for(let j=2;j<Math.min(12,o.length/2)&&D(b,c)<R;j++)b=o[(k+j)%o.length];
    if(Math.min(D(a,c),D(b,c))<R*.6||dot(unit(sub(c,a)),unit(sub(b,c)))>.91)continue;
    if(Math.abs(cross(unit(sub(c,a)),axis))<.12||Math.abs(cross(unit(sub(b,c)),axis))<.12)continue;
    const near=add(J,dir,-Math.min(L*.2,Math.max(10,R*1.7)));if(!verify(near,J))continue;
    // Short local segments validate the movement; actual distant vertices
    // and the rest of the curves remain unchanged.
    const p0=add(c,unit(sub(a,c)),Math.min(D(c,a),R*1.6)),p1=add(c,unit(sub(b,c)),Math.min(D(c,b),R*1.6));
    if(D(c,J)>.2&&(!verify(p0,J)||!verify(J,p1)))continue;
    let score=distance+D(c,J)*.9;if(!candidate||score<candidate.score)candidate={k,c,J,score};
   }
   if(!candidate)continue;let {k,c,J}=candidate;
   // No extension past a neighbouring real corner; do not move other
   // guide nodes except minute projection onto their own measured axis.
   const endT=dot(sub(J,q[0]),dir);if(endT<L-R*1.5||endT>L+R*1.5)continue;
   const prev=o[(k+o.length-1)%o.length],next=o[(k+1)%o.length];if(D(prev,J)<.05||D(next,J)<.05)continue;
   o[k]=J;q=q.slice(0,-1).filter(a=>dot(sub(J,a),dir)>.03).map(project);q.push(J);p=rev?q.reverse():q;
   // Retain an exact junction for any other already-connected strokes.
   for(let z=0;z<out.length;z++)if(z!==i){const a=out[z],pp=a.p.map((v,j)=>(j===0||j===a.p.length-1)&&D(v,c)<.12?J:v);if(pp.some((v,j)=>v!==a.p[j]))out[z]={...a,p:pp}}
  }
  out[i]={...v,p};
 }
 return {outline:o,paths:out};
}
// Structural drafting graph fallback for crowded drawings. Retain geometry
// before classifying it as cut boundaries. A rectangle of construction
// cells or a carrier sheet must never be filled as one garment.
export function digital64Draft(raw,tracks,refPixels,verify,original=raw){
 const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),dot=(a,b)=>a.x*b.x+a.y*b.y,cross=(a,b)=>a.x*b.y-a.y*b.x,unit=v=>{const L=Math.hypot(v.x,v.y)||1;return{x:v.x/L,y:v.y/L}};
 const len=p=>p.reduce((s,q,i)=>i?s+D(p[i-1],q):0,0),seg=(q,a,b)=>{let u=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(q,a),u)/(dot(u,u)||1)));return Math.hypot(q.x-a.x-u.x*t,q.y-a.y-u.y*t)};
 const near=(q,p)=>{let d=Infinity;for(let i=1;i<p.length;i++)d=Math.min(d,seg(q,p[i-1],p[i]));return d},md=Math.max(22,refPixels*.15),long=Math.max(55,refPixels*.38),tol=Math.max(1.2,Math.min(2.6,refPixels*.009));
 const dense=p=>p.flatMap((a,i)=>i===p.length-1?[a]:Array.from({length:Math.max(1,Math.ceil(D(a,p[i+1])/7))},(_,j)=>{let b=p[i+1],t=j/Math.max(1,Math.ceil(D(a,b)/7));return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}}));
 let pool=[];
 function add(p,closed=false,track=false){
  if(p.length<2)return;let L=len(p);if(L<md*.65)return;
  if(closed){const q=p.slice(0,-1),angles=q.map((a,i)=>Math.abs(cross(unit(sub(a,q[(i+q.length-1)%q.length])),unit(sub(q[(i+1)%q.length],a)))));if(L<long*1.7||angles.filter(x=>x>.65).length<3)return;pool.push({p,closed:true,curved:false,L,track});return}
  // Split sharp junction turns; never connect across an unrelated stroke.
  let start=0;for(let j=1;j<p.length-1;j++){const a=p[j-1],b=p[j],c=p[j+1];if(D(a,b)<3||D(b,c)<3)continue;if(dot(unit(sub(b,a)),unit(sub(c,b)))<.65){piece(p.slice(start,j+1));start=j}}
  piece(p.slice(start));
  function piece(q){let L=len(q);if(L<md*.65||D(q[0],q.at(-1))<L*.40)return;let a=q[0],b=q.at(-1),axis=unit(sub(b,a)),r=q.map(v=>Math.abs(cross(sub(v,a),axis)));
   // A long coherent nearly straight ruler stroke is more reliable than
   // a few pixels of local curvature. Keep true corners as separate runs.
   if(Math.max(...r)<=tol*1.7)q=[a,b];else if(q.length>2&&L>long){let best=null;for(let i=0;i<q.length-1;i++)for(let j=i+1;j<q.length;j++){let A=q[i],B=q[j],d=D(A,B);if(d<Math.max(long,L*.77))continue;let u=unit(sub(B,A)),z=q.slice(i,j+1);if(z.every(v=>Math.abs(cross(sub(v,A),u))<tol*1.7)&&(!best||d>best.d))best={A,B,d}}if(best)q=[best.A,best.B]}
   if(q.length>=2&&len(q)>=md*.65)pool.push({p:q,closed:false,curved:q.length>2,L:len(q),track});
  }
 }
 for(let v of tracks)if(v.support>=6&&v.jitter<.32&&v.length>=long*.72)add(v.p,v.closed,true);
 for(let v of raw)if(v.p.length>=2&&len(v.p)>=md*.65)add(v.p,v.closed,false);
 // Preserve long, independently observed strokes first. Repeated fragments
 // are spatially tested instead of processing hundreds of glyphs pairwise.
 pool.sort((a,b)=>b.L*(b.track?.92:1)-a.L*(a.track?.92:1));let kept=[];
 for(let v of pool){if(kept.length>=175)break;let samples=dense(v.p);if(samples.filter(q=>kept.some(k=>near(q,k.p)<tol*1.28)).length/samples.length>.83)continue;
  const support=samples.length>=3?v.p.slice(1).filter((b,i)=>D(b,v.p[i])<5||verify(v.p[i],b)).length/Math.max(1,v.p.length-1):0;if(support<.60&&v.L<long)continue;
  kept.push(v);
 }
 // Combine collinear fragments only on their common ruler axis. Parallel
 // edges of a dart or facing with distinct centres are never averaged.
 for(let pass=0;pass<10;pass++){let changed=false;
  outer:for(let i=0;i<kept.length;i++){let a=kept[i];if(a.closed||a.p.length!==2)continue;let [A,B]=a.p,u=unit(sub(B,A)),L=D(A,B);
   for(let j=i+1;j<kept.length;j++){let b=kept[j];if(b.closed||b.p.length!==2)continue;let [C,E]=b.p,dir=unit(sub(E,C));if(Math.abs(dot(dir,u))<.994||Math.max(Math.abs(cross(sub(C,A),u)),Math.abs(cross(sub(E,A),u)))>tol*1.5)continue;
    let t=[dot(sub(C,A),u),dot(sub(E,A),u)].sort((a,b)=>a-b),gap=Math.max(0,t[0]-L,-t[1]);if(gap>Math.min(long*.42,refPixels*.12))continue;
    let lo=Math.min(0,t[0]),hi=Math.max(L,t[1]),P={x:A.x+u.x*lo,y:A.y+u.y*lo},Q={x:A.x+u.x*hi,y:A.y+u.y*hi};if(gap>tol&&!verify({x:A.x+u.x*Math.min(L,t[1]),y:A.y+u.y*Math.min(L,t[1])},{x:A.x+u.x*Math.max(0,t[0]),y:A.y+u.y*Math.max(0,t[0])}))continue;
    kept[i]={...a,p:[P,Q],L:hi-lo};kept.splice(j,1);changed=true;break outer;
   }
  }if(!changed)break;
 }
 // Texture is repeated, short, parallel strokes without a structural
 // end junction. A real short corner, crossing or dart tip is protected.
 const attached=(q,v)=>kept.some(k=>k!==v&&k.L>=long&&near(q,k.p)<tol*2.4);
 const hatch=new Set();
 for(const v of kept){if(v.closed||v.p.length!==2||v.L>long*2.1)continue;const [A,B]=v.p,u=unit(sub(B,A));let peers=0;
  for(const k of kept){if(k===v||k.closed||k.p.length!==2||k.L>long*2.3||k.L<md*.8)continue;const [C,E]=k.p,dir=unit(sub(E,C));if(Math.abs(dot(u,dir))<.96)continue;const d=Math.abs(cross(sub(C,A),u));if(d<tol*3||d>long*.9)continue;let t=[dot(sub(C,A),u),dot(sub(E,A),u)].sort((a,b)=>a-b);if(Math.min(v.L,t[1])-Math.max(0,t[0])<Math.min(v.L,k.L)*.12)continue;peers++}
  if(peers>=3&&(!attached(A,v)||!attached(B,v)||v.L<long))hatch.add(v);
 }
 kept=kept.filter(v=>!hatch.has(v)&&(v.L>=long*.72||v.closed||attached(v.p[0],v)&&attached(v.p.at(-1),v)));
 // Recover short structural continuations cut at intersections. A
 // fragment must follow the incoming tangent and have source support.
 const fragments=original.filter(v=>!v.closed&&v.p.length>=2&&len(v.p)>=md*.34&&len(v.p)<long*.85);
 for(let pass=0;pass<3;pass++){let changed=false;
  for(const v of kept){if(v.closed||v.p.length<3||v.L<long||!v.curved)continue;
   for(const reverse of [false,true]){let p=reverse?v.p.slice().reverse():v.p.slice(),a=p.at(-1),u=unit(sub(a,p[Math.max(0,p.length-2)])),best=null;
    for(const f of fragments){for(const rev of [false,true]){let q=rev?f.p.slice().reverse():f.p,b=q[0],c=q[1],gap=D(a,b);if(gap>Math.min(37,refPixels*.14)||dot(u,unit(sub(c,b)))<.70||gap>2&&dot(u,unit(sub(b,a)))<.68||gap>4&&!verify(a,b))continue;
     if(q.some(x=>near(x,p)<tol*1.7)&&q.filter(x=>near(x,p)<tol*1.7).length/q.length>.55)continue;
     if(!verify(b,c)&&D(b,c)>5)continue;let score=gap+(1-dot(u,unit(sub(c,b))))*12;if(!best||score<best.score)best={q,score};
    }}
    if(best){let joined=p.concat(best.q.filter(q=>D(q,a)>.25));if(len(joined)<v.L+long*.9){v.p=reverse?joined.reverse():joined;v.L=len(v.p);changed=true}}
   }
  }if(!changed)break;
 }
 // Snap close terminal junctions onto long ruler lines without changing
 // their axes. Intersection splitting on the calibrated plane comes later.
 kept.sort((a,b)=>b.L-a.L);for(let i=0;i<kept.length;i++){const v=kept[i];if(v.closed)continue;let p=v.p.slice();
  for(let j of [0,p.length-1]){let q=p[j],best=null;for(let k=0;k<i;k++){let g=kept[k];if(g.closed||g.p.length!==2||g.L<long)continue;let [A,B]=g.p,u=unit(sub(B,A)),s=dot(sub(q,A),u),J={x:A.x+u.x*s,y:A.y+u.y*s},d=D(q,J);if(s<0||s>g.L||d>tol*2.2||Math.abs(dot(unit(sub(p[j===0?1:j-1],q)),u))>.95)continue;if(!best||d<best.d)best={J,d}}
   if(best)p[j]=best.J
  }if(D(p[0],p.at(-1))>1)v.p=p;
 }
 // Recover small four-sided construction details (e.g. a pocket
 // or an angular inset) from independent observed sides. Never invent a
 // rectangular detail from a mere bounding box, nor close a weak contour.
 const sides=[],minSide=Math.max(9,refPixels*.047),maxSide=Math.max(55,refPixels*.80);
 for(const v of original)if(!v.closed)for(let i=1;i<v.p.length;i++){const a=v.p[i-1],b=v.p[i],L=D(a,b);if(L>=minSide&&L<=maxSide)sides.push({a,b,L,u:unit(sub(b,a))})}
 sides.sort((a,b)=>b.L-a.L);sides.length=Math.min(sides.length,210);
 const meet=(a,b)=>{const r=sub(b.a,a.a),x=cross(a.u,b.u);if(Math.abs(x)<.55)return null;const t=cross(r,b.u)/x,z=cross(r,a.u)/x;return {p:{x:a.a.x+a.u.x*t,y:a.a.y+a.u.y*t},t,z}};
 function overlapSide(a,p,q){let t=[dot(sub(p,a.a),a.u),dot(sub(q,a.a),a.u)].sort((a,b)=>a-b),L=t[1]-t[0];return Math.max(0,Math.min(a.L,t[1])-Math.max(0,t[0]))>=Math.min(a.L,L)*.66&&Math.max(0,t[0],a.L-t[1])<Math.max(8,L*.60)}
 const rects=[],proposals=[];
 for(let i=0;i<sides.length&&proposals.length<400;i++)for(let j=i+1;j<sides.length&&proposals.length<400;j++){let a=sides[i],b=sides[j],sep=Math.abs(cross(sub(b.a,a.a),a.u));if(sep<minSide*1.45||sep>maxSide||Math.abs(dot(a.u,b.u))<.976)continue;
  let crossers=[];for(let k=0;k<sides.length;k++){if(k===i||k===j)continue;let c=sides[k];if(Math.abs(dot(a.u,c.u))>.28)continue;let x=meet(a,c),y=meet(b,c);if(!x||!y||D(x.p,y.p)<minSide||D(x.p,y.p)>maxSide||!overlapSide(c,x.p,y.p)||x.t< -maxSide*.36||x.t>a.L+maxSide*.36||y.t< -maxSide*.36||y.t>b.L+maxSide*.36)continue;crossers.push({c,x,y})}
  for(let k=0;k<crossers.length;k++)for(let l=k+1;l<crossers.length;l++){const c=crossers[k],d=crossers[l];if(Math.abs(dot(c.c.u,d.c.u))<.976)continue;const p=[c.x.p,d.x.p,d.y.p,c.y.p],L=D(p[0],p[1]),W=D(p[1],p[2]);if(L<minSide*1.8||L>maxSide||W<minSide*1.4||W>maxSide||L/W<.20||L/W>5||!overlapSide(a,p[0],p[1])||!overlapSide(b,p[3],p[2]))continue;
   // At least one side is absent from the structural graph, and all
   // four edges must be confirmed against the original raster.
   let missing=p.map((q,i)=>{let r=p[(i+1)%4];return [.25,.5,.75].filter(t=>!kept.some(v=>near({x:q.x+(r.x-q.x)*t,y:q.y+(r.y-q.y)*t},v.p)<tol*1.8)).length});
   if(!missing.some(n=>n>=2))continue;
   let center={x:p.reduce((s,q)=>s+q.x,0)/4,y:p.reduce((s,q)=>s+q.y,0)/4};proposals.push({p,L,W,center,score:Math.min(a.L,L)+Math.min(b.L,L)+Math.min(c.c.L,W)+Math.min(d.c.L,W)});if(proposals.length>400)break;
  }
 }
 proposals.sort((a,b)=>b.score-a.score);
 for(const r of proposals.slice(0,80)){if(rects.some(s=>D(s.center,r.center)<Math.min(r.L,r.W)*.6))continue;if(!r.p.every((p,i)=>verify(p,r.p[(i+1)%4])))continue;rects.push(r);if(rects.length>=12)break}
 for(const r of rects){const chain=r.p.concat(r.p[0]);kept=kept.filter(v=>v.closed||v.L>2*(r.L+r.W)||!dense(v.p).every(q=>near(q,chain)<tol*1.7));kept.push({p:r.p,closed:true,curved:false,L:2*(r.L+r.W)})}
 return kept.map(({p,closed,curved})=>({p,closed,curved}));
}
// Import multiple disjoint pieces or independent construction lines through
// the native converter with a single origin and a single undo operation.
export function digital64Geometry(H,outlines,marks,quality,name,source,detail){
 if(!quality?.ok)throw Error('Completa la calibración antes de añadir el molde.');
 const all=outlines.map(p=>p.map(H)),mapped=marks.map(m=>({...m,p:m.p.map(H)})),points=[...all.flat(),...mapped.flatMap(m=>m.p)];
 if(!points.length||all.some(p=>p.length>1800||!validPoly(p)))throw Error('No se pudo reconstruir un contorno válido sin deformarlo. Prueba una captura más clara.');
 const b=FormImport33.bounds(points),shift=q=>FormRaster33.P(q.x-b.x,q.y-b.y),paths=all.map((p,i)=>({p:p.map(shift),closed:true,role:'patron',label:name+(all.length>1?' '+(i+1):''),group:'DIGITAL64-'+i,layer:'CONTORNO'}));
 for(const m of mapped){if(!m.p.length)continue;const owners=all.flatMap((p,i)=>m.p.every(q=>w40Inside(q,p)||gradeNearest26(p,q).d<=.005)?[i]:[]);
  paths.push({p:m.p.map(shift),closed:!!m.closed,role:'construccion',label:m.label,group:owners.length===1?'DIGITAL64-'+owners[0]:'',layer:'construccion',...(owners.length===1?{owner33:owners[0]}:{}),curved:!!m.curved});
 }
 digital46JoinNodes(paths);
 return {unit:'cm',format:'Digitalización asistida',paths,texts:[],skipped:[],notes:[],quality:{...quality},digitization34:{source:String(source||'imagen').slice(0,160),refWidth:detail.w,refHeight:detail.h,quality:{...quality},method:detail.method,scale:detail.scale,converted:detail.converted,scaleFactor:quality.factor,outputFactor:quality.outputFactor,annotations:[],autoName:detail.autoName}};
}
export function digital64Insert(data){
 const stage=import33Objects(data,data.digitization34.source);
 if(stage.unlinked.length||!stage.objects.length)throw Error('Una referencia no está vinculada al patrón. Revisa su ubicación.');
 for(const b of stage.bases){b.o.digital34=data.digitization34;b.o.userNodes84=gradeSmartNodes210(b.o,'balanced').anchors}
 let right=-Infinity,bottom=Infinity;for(const o of items){if(!o.p?.length)continue;const b=FormImport33.bounds(geo(o).p);right=Math.max(right,b.X);bottom=Math.min(bottom,b.y)}
 const dx=Number.isFinite(right)?right+10:0,dy=Number.isFinite(bottom)?bottom:0;
 const constructions=data.paths.filter(p=>p.role==='construccion');
 for(let j=stage.bases.length;j<stage.objects.length;j++){const o=stage.objects[j],m=constructions[j-stage.bases.length];o.digitalTrace46=true;
  // Never allow a spline that departs from the sampled geometry. The
  // editable polyline is the lossless fallback at the validated samples.
  if(m?.curved&&!m.closed&&o.p.length>=3&&o.p.length<=300){const trace=digital52CurveTrial(o.p),trial={...o,...trace},poly=o.p,owner=o._owner33;let max=.035;
   if(geo(trial).p.every(q=>{let d=Infinity;for(let i=1;i<poly.length;i++){const a=poly[i-1],b=poly[i],u={x:b.x-a.x,y:b.y-a.y},t=Math.max(0,Math.min(1,((q.x-a.x)*u.x+(q.y-a.y)*u.y)/(u.x*u.x+u.y*u.y||1)));d=Math.min(d,Math.hypot(q.x-a.x-u.x*t,q.y-a.y-u.y*t))}return d<=max&&(!owner||w40Inside(q,owner.p)||gradeNearest26(owner.p,q).d<=.005)})){Object.assign(o,trace)}
  }
 }
 let next=id;for(const o of stage.objects){o.id=next++;o.p=o.p.map(p=>P(p.x+dx,p.y+dy))}for(const o of stage.objects)if(o._owner33){o.source=o._owner33.id;delete o._owner33}
 id=next;saveNew(stage.objects);selected=new Set((stage.bases.length?stage.bases.map(b=>b.o):stage.objects).map(o=>o.id));cadFit(stage.objects);const T=digital34TextFactory();tell(T('Patrón digitalizado')+' · '+stage.objects.length+' '+T('referencias.'));
 return stage.bases.map(b=>b.o);
}
export function patchDigitizationGeneral64(html){
 const rep=(a,b)=>{if(html.split(a).length!==2)throw Error('Digitalización general64: '+a.slice(0,100));html=html.replace(a,b)};
 const card=digital64ColorCard.toString(),refine=digital64RefineCard.toString(),joint=digital64RulerJunctions.toString(),draft=digital64Draft.toString(),geo=digital64Geometry.toString(),ins=digital64Insert.toString();
 rep('function digital40FindReference(rgba,w,h,roi=false){',card+'\n'+refine+'\nfunction digital40FindReference(rgba,w,h,roi=false){');
 rep(' // Second pass: a pale reference on shaded paper may not be a single',' if(!out.length){const material=digital64ColorCard(rgba,w,h,roi);if(material.length)return material}\n // Second pass: a pale reference on shaded paper may not be a single');
 rep('digital40FindReference.toString()+\';onmessage', 'digital64ColorCard.toString()+\';\'+digital40FindReference.toString()+\';onmessage');
 rep('const rgba58=ctx.getImageData(0,0,w,h).data,initial58=', 'const rgba58=ctx.getImageData(0,0,w,h).data;if(c.material64){const local={...c,p:c.p.map(p=>({x:(p.x-x)*sx,y:(p.y-y)*sy}))},v=digital64RefineCard(rgba58,w,h,local);if(v&&v.support>=.69)return {...c,p:v.p.map(p=>({x:x+p.x/sx,y:y+p.y/sy})),errorPx:Math.max(1,v.errorPx/Math.min(sx,sy)),precise53:true};}const initial58=');
 // Worker exports dependencies explicitly, including recursive vectorization.
 rep("function digital41Vectorize(rgba,w,h,reference,sensitivity=55,preferred='auto'){",joint+'\n'+draft+"\nfunction digital41Vectorize(rgba,w,h,reference,sensitivity=55,preferred='auto',multiAllowed64=true){");
 rep("digital41Vectorize.toString()+';onmessage", "digital64RulerJunctions.toString()+';'+digital64Draft.toString()+';'+digital41Vectorize.toString()+';onmessage");
 rep(" if(source.found[1]?.area>chosen.area*.43)return {reason:'ambiguous'};",` if(source.found[1]?.area>chosen.area*.18){
  // Disjoint substantial components can be processed independently, with
  // the same calibration and original coordinate frame (bounded count).
  if(!multiAllowed64)return {reason:'ambiguous'};
  const parts=source.found.filter(q=>q.area>=chosen.area*.18).slice(0,5),separate=parts.every((a,i)=>parts.slice(i+1).every(b=>a.X+8<b.x0||b.X+8<a.x0||a.Y+8<b.y0||b.Y+8<a.y0));
  if(!separate)return {reason:'ambiguous'};
  let outlines=[],paths=[],regions=[],limited=false;
  for(const a of parts){let pad=Math.max(8,Math.min(25,Math.round(Math.min(a.X-a.x0,a.Y-a.y0)*.07))),x=Math.max(0,a.x0-pad),y=Math.max(0,a.y0-pad),W=Math.min(w,a.X+pad+1)-x,H=Math.min(h,a.Y+pad+1)-y,pix=new Uint8ClampedArray(W*H*4);
   for(let j=0;j<H;j++)pix.set(rgba.subarray(((y+j)*w+x)*4,((y+j)*w+x+W)*4),j*W*4);
   const q=digital41Vectorize(pix,W,H,reference.map(p=>({x:p.x-x,y:p.y-y})),sensitivity,kind,false);
   if(q.reason!=='ok'||q.draft64||q.outline.length<3)return {reason:'ambiguous'};const map=p=>({x:p.x+x,y:p.y+y});
   outlines.push(q.outline.map(map));paths.push(...q.paths.map(v=>({...v,p:v.p.map(map)})));regions.push(...(q.annotationRegions||[]).map(v=>({...v,x:v.x+x,X:v.X+x,y:v.y+y,Y:v.Y+y})));limited=limited||q.limited;
  }
  return {reason:'ok',kind,outline:outlines[0],outlines64:outlines,paths,annotationRegions:regions.slice(0,28),enhanced:new Uint8ClampedArray(rgba),limited};
 }`);
 // Use the geometry-preserving junction result instead of adding a kink.
 rep('vectors=joinExteriorGuide(outline,fair.paths,refPixels,verifyReliefStroke);','const locked64=digital64RulerJunctions(outline,fair.paths,refPixels,verifyReliefStroke);outline=locked64.outline;vectors=locked64.paths;');
 // Independent track list is already computed. Use longer structural
 // fragments rather than silently bypassing the cleaning on dense drafts.
 rep(' const rawVectors=vectors;\n if(kind===\'drawn\'&&vectors.length<=110',` const rawVectors=vectors;
 if(kind==='drawn'&&vectors.length>110&&tracks.length>=12){
  const structural=rawVectors.filter(v=>v.p.length>=2&&v.p.reduce((s,q,i)=>i?s+Math.hypot(q.x-v.p[i-1].x,q.y-v.p[i-1].y):0,0)>Math.max(18,refPixels*.12)).sort((a,b)=>b.p.reduce((s,q,i)=>i?s+Math.hypot(q.x-b.p[i-1].x,q.y-b.p[i-1].y):0,0)-a.p.reduce((s,q,i)=>i?s+Math.hypot(q.x-a.p[i-1].x,q.y-a.p[i-1].y):0,0)).slice(0,105);
  const cleaned=stripGrainlines(cleanDrawnPaths(structural,tracks),rawVectors);
  const p=stripGrainlines(digital64Draft(cleaned,tracks,refPixels,verifyReliefStroke,rawVectors),rawVectors);
  if(p.length>=8)return {reason:'ok',kind:'drawn',outline:[],outlines64:[],draft64:true,paths:p,enhanced,limited:true,inkCount,excludedLabels,annotationRegions};
 }
 if(kind==='drawn'&&vectors.length<=110`);
 // Downsampled results are mapped once. Dense drafting has no inferred
 // boundary and disjoint pieces do not undergo the old single-piece pass.
 rep('result.outline=result.outline.map(map);result.paths=', 'result.outline=result.outline.map(map);if(result.outlines64)result.outlines64=result.outlines64.map(p=>p.map(map));result.paths=');
 rep('if(allowRepair&&Math.max(w,h)>1600&&digital52RecoverGeometry(result,null,ref))','if(allowRepair&&!result.outlines64&&Math.max(w,h)>1600&&digital52RecoverGeometry(result,null,ref))');
 rep('if(allowRepair){try{result=await digital58RefineImageGeometry','if(allowRepair&&!result.outlines64){try{result=await digital58RefineImageGeometry');
 // The native-resolution refinement must retain the ruler axis even
 // when the adjacent raster outline vertex is independently refined.
 rep(" if(paths.some(v=>v.p.some((q,i)=>!inside(q,corrected)",` // Independent source-fit ruler axis takes priority at shared corners.
 const locks64=new Map(),originalCorrected64=corrected.slice();
 for(let j=0;j<geometry.paths.length;j++){
  const v=geometry.paths[j];if(v.closed||v.curved||v.p.length<2)continue;const A=v.p[0],B=v.p.at(-1),L=D(A,B),u=sub(B,A);
  if(L<Math.max(40*step,rad*8)||v.p.some(q=>Math.abs(cross(sub(q,A),u))/L>step*.25))continue;
  const f=fit(A,B,true);if(!f)continue;const axis=sub(f.b,f.a),ll=dot(axis,axis),project=q=>{let t=dot(sub(q,f.a),axis)/ll;return {x:f.a.x+axis.x*t,y:f.a.y+axis.y*t}};
  const changes=[];let okay=true;
  for(let k=0;k<v.p.length;k++){const q=v.p[k],current=paths[j].p[k],h=near(q,outline);let p=project(current),corner=-1;
   if(h.d<.12*step){
    if(h.t<.003||h.t>.997){corner=h.t<.003?h.i:(h.i+1)%N;p=project(corrected[corner]);if(D(p,corrected[corner])>Math.min(move,step*2.6)){okay=false;break}}
    else{const z=intersection(f.a,f.b,corrected[h.i],corrected[(h.i+1)%N]);if(!z||z.z<-.001||z.z>1.001){okay=false;break}p=z.p}
   }
   if(D(q,p)>move*1.4||locks64.has(key(q))&&D(locks64.get(key(q)),p)>.12*step){okay=false;break}changes.push({q,p,corner});
  }
  if(!okay)continue;for(const {q,p,corner} of changes){locks64.set(key(q),p);if(corner>=0)corrected[corner]=p}
 }
 if(valid(corrected)){for(let j=0;j<geometry.paths.length;j++)for(let k=0;k<geometry.paths[j].p.length;k++){const z=locks64.get(key(geometry.paths[j].p[k]));if(z)paths[j].p[k]=z}}
 else corrected.splice(0,corrected.length,...originalCorrected64);
 // An interior three-way junction follows the same priority. Two
 // independently traced branches already sharing a nearby endpoint
 // approach from opposite sides of the ruler. Join onto the measured
 // line without moving that line or flattening their preceding controls.
 for(let g=0;g<paths.length;g++){
  const guide=paths[g];if(guide.closed||guide.curved||guide.p.length<2)continue;const a=guide.p[0],b=guide.p.at(-1),u=sub(b,a),L=D(a,b);if(L<Math.max(70*step,rad*10)||guide.p.some(q=>Math.abs(cross(sub(q,a),u))/L>step*.22))continue;
  if(!fit(geometry.paths[g].p[0],geometry.paths[g].p.at(-1),true))continue;
  const eps=Math.max(1.2,step*2.5),signed=q=>cross(u,sub(q,a))/L;
  for(let j=0;j<paths.length;j++){if(j===g||paths[j].closed||paths[j].p.length<2)continue;const p=paths[j].p;
   for(let k of [0,p.length-1]){const q=p[k],t=dot(sub(q,a),u)/(L*L);if(t<.04||t>.96||Math.abs(signed(q))>eps||Math.abs(signed(q))<1e-8)continue;
    const side=signed(p[k===0?1:k-1]);if(Math.abs(side)<eps*1.1)continue;
    const J={x:a.x+u.x*t,y:a.y+u.y*t};let shared=null;
    for(let z=0;z<paths.length&&!shared;z++){if(z===g||z===j||paths[z].closed||paths[z].p.length<2)continue;const pp=paths[z].p;for(const r of [0,pp.length-1]){if(D(q,pp[r])>step*.9||side*signed(pp[r===0?1:r-1])>=0)continue;shared={z,r};break}}
    if(shared){p[k]=J;paths[shared.z].p[shared.r]=J;}
   }
  }
 }
 if(paths.some(v=>v.p.some((q,i)=>!inside(q,corrected)`);
 // No mutation of the previously measured guide by native correction:
 // measured straight paths are fitted on their own axis in the existing
 // native pass; reapply junction priority to its output before returning.
 rep('function digital34Open(initialFile=null){',geo+'\n'+ins+'\nfunction digital34Open(initialFile=null){');
 rep('let snapped59=null,exactCache59=null;let step=0,','let draft64=false,outlines64=null;let snapped59=null,exactCache59=null;let step=0,');
 rep('function shape(){if(dirty){','function shape(){if(outlines64){if(!dirty)return dataDim;dirty=false;dataDim=null;mappedMarks=[];valid=false;resultCurves=0;calibrationRisk53=0;if(!H||!closed)return null;try{const all=outlines64.map(p=>p.map(H));if(all.some(p=>!validPoly(p)))return null;const noded=digital46JoinNodes([...all.map(p=>({p,closed:true})),...marks.map(m=>({p:m.p.map(H),closed:m.closed}))]),points=noded.flatMap(v=>v.p);if(!points.length)return null;const borders=noded.slice(0,all.length).map(v=>v.p);dataDim={p:points,b:F.bounds(points),borders64:borders};mappedMarks=noded.slice(all.length).map((v,i)=>({...v,curved:!!marks[i].curved}));resultCurves=mappedMarks.filter(v=>v.curved).length;valid=true;calibrationRisk53=digital53CalibrationRisk(R.homography,ref,+el(\'rw\').value,+el(\'rh\').value,points.map(p=>p),calibrationCache53?.errorPx??1.5,quality.outputFactor);return dataDim}catch(e){return null}}if(dirty){');
 // Risk calculation receives source pixels, not calibrated coordinates.
 rep('points.map(p=>p),calibrationCache53','[...outlines64.flat(),...marks.flatMap(m=>m.p)],calibrationCache53');
 rep("line(a.g,contour.map(to),true,'#35ecc2',null,1.6);","if(outlines64){for(const p of outlines64)line(a.g,p.map(to),true,'#35ecc2',null,1.6)}else line(a.g,contour.map(to),true,'#35ecc2',null,1.6);");
 rep("line(g,dim.p.map(to),true,'#71e1f1','#23516b',2);","if(dim.borders64){for(const p of dim.borders64)line(g,p.map(to),true,'#71e1f1','#23516b',2)}else line(g,dim.p.map(to),true,'#71e1f1','#23516b',2);");
 rep("el('nodes').textContent=contour.length||'—';","el('nodes').textContent=(outlines64?outlines64.reduce((s,p)=>s+p.length,0):contour.length)||'—';");
 rep("function load(c,file){snapped59=null;","function load(c,file){outlines64=null;draft64=false;snapped59=null;");
 rep("contour=[];closed=false;marks=[];enhanced=null;showEnhanced=false;dirty=true;","contour=[];closed=false;marks=[];outlines64=null;draft64=false;enhanced=null;showEnhanced=false;dirty=true;");
 rep("if(v.reason==='ok'){vectorCache={key,result:v};contour=v.outline;","if(v.reason==='ok'&&v.outlines64){vectorCache={key,result:v};outlines64=v.outlines64;draft64=!!v.draft64;contour=v.outline;closed=true;enhanced=v.enhanced;showEnhanced=true;method=draft64?'automatic-construction':'automatic-drawn';regions=v.annotationRegions||[];marks=v.paths.map((m,i)=>({...m,role:'construccion',label:T(m.curved?'Curva detectada':'Trazo detectado')+' '+(i+1),auto:true,diameter:0}));rawMarks=marks.slice();warning=!!v.limited;resultInfo=draft64?T('Se conservaron los trazos de construcción. Extrae las piezas en el plano cuando sus contornos estén verificados.'):T('Patrón reconstruido. Comprueba la vista previa y añádelo al plano.')}else if(v.reason==='ok'){vectorCache={key,result:v};contour=v.outline;");
 rep("const result=digital34Geometry(H,contour,marks,quality,el('name').value.trim(),source,","const result=(outlines64?digital64Geometry:digital34Geometry)(H,outlines64||contour,marks,quality,el('name').value.trim(),source,");
 rep("digital34Insert(result);finishDialog()","(outlines64?digital64Insert:digital34Insert)(result);finishDialog()");
 rep("if(image&&contour.length&&!confirm","if(image&&(contour.length||marks.length)&&!confirm");
 // Existing translation factory accepts a dictionary of the six supported
 // languages. Reuse the localized factory for the one additional warning.
 rep("function digital34TextFactory(){","function digital34TextFactory(){");
 // This literal is handled via current locale using the app's existing
 // local-language factory shim instead of a Spanish fallback.
 const literal="Se conservaron los trazos de construcción. Extrae las piezas en el plano cuando sus contornos estén verificados.";
 const translations=["Construction lines were retained. Extract the pieces on the drafting plane once their outlines are verified.","Les lignes de construction ont été conservées. Extrayez les pièces sur le plan après avoir vérifié leurs contours.","As linhas de construção foram preservadas. Extraia as peças no plano após verificar os contornos.","Die Konstruktionslinien wurden beibehalten. Extrahieren Sie die Teile auf der Zeichenfläche, sobald ihre Konturen geprüft sind.","Le linee di costruzione sono state conservate. Estrai i pezzi sul piano dopo aver verificato i contorni."];
 // The main translator has locale-specific dynamic mappings; add to the
 // wizard's own dictionary (see its declaration).
 const needle='const dict=';const idx=html.indexOf(needle,html.indexOf('function digital34TextFactory(){'));if(idx<0)throw Error('wizard translation dictionary');
 // Insert in factory's dictionary object exactly, preserving all old keys.
 const open=html.indexOf('{',idx);html=html.slice(0,open+1)+JSON.stringify(literal)+':'+JSON.stringify(translations)+','+html.slice(open+1);
 return html;
}
