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
`;
