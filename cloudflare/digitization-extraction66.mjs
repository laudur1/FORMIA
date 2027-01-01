// Optional extraction controls and planar topology for photographed drafts.
// All tolerance is in source pixels (relative to the measured reference), never in garment-specific coordinates.
export function digital66Settings(value={}){
 const continuity=['strict','normal','more'].includes(value?.continuity)?value.continuity:'normal';
 return {continuity,detail:value?.detail==='more'?'more':'normal',draft:value?.draft===true};
}
export function digital66Repair(input,raw,refPixels,verify,options={}){
 const mode=options.continuity||'normal',extra=options.detail==='more',D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),dot=(a,b)=>a.x*b.x+a.y*b.y,cross=(a,b)=>a.x*b.y-a.y*b.x,unit=v=>{let l=Math.hypot(v.x,v.y)||1;return{x:v.x/l,y:v.y/l}},plus=(a,b,t)=>({x:a.x+t*b.x,y:a.y+t*b.y});
 const maxGap=Math.max(2,Math.min(mode==='more'?19:mode==='strict'?5:12,refPixels*(mode==='more'?.068:mode==='strict'?.018:.042))),eps=.25;
 const paths=input.filter(v=>v.p?.length>=2).map(v=>({...v,p:v.p.map(p=>({...p}))}));
 const segments=()=>paths.flatMap((v,i)=>v.p.flatMap((a,j)=>j+1<v.p.length||v.closed?[{i,j,a,b:v.p[(j+1)%v.p.length]}]:[])).filter(q=>D(q.a,q.b)>.1);
 const closest=(p,a,b)=>{let u=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),u)/(dot(u,u)||1))),q=plus(a,u,t);return{p:q,d:D(p,q),t}};
 const evidence=(a,b)=>D(a,b)<=.8||verify(a,b);
 let joined=0,recovered=0;
 // Recover a small observed feature only if both ends touch the existing graph.
 // It cannot be recovered from a glyph just because its length exceeds a threshold.
 if(extra&&paths.length<170){let ss=segments();const nearest=p=>ss.reduce((best,s)=>{let q=closest(p,s.a,s.b);return !best||q.d<best.d?q:best},null);
  const min=Math.max(5,refPixels*.023),max=refPixels*.32;
  for(const v of raw){if(paths.length>=180||v.closed||v.p?.length<2||v.p.length>10)continue;let len=v.p.reduce((s,p,i)=>i?s+D(p,v.p[i-1]):0,0);if(len<min||len>max)continue;const a=nearest(v.p[0]),b=nearest(v.p.at(-1));if(!a||!b||Math.max(a.d,b.d)>Math.min(maxGap,3.5)||D(a.p,b.p)<min*.7)continue;
   if(v.p.slice(1).some((p,i)=>D(p,v.p[i])>2&&!verify(v.p[i],p)))continue;
   if(v.p.every(p=>nearest(p).d<1.7))continue;
   paths.push({...v,p:v.p.map(p=>({...p}))});recovered++;if(recovered>=24)break;
  }
 }
 // Extension-only repair. Straight ruler axes never rotate or move sideways;
 // curve controls and all confirmed corners remain unchanged.
 for(let pass=0;pass<2;pass++){
  let ss=segments(),ends=[];for(let i=0;i<paths.length;i++){let p=paths[i].p;if(paths[i].closed||p.length<2)continue;for(const j of [0,p.length-1]){let a=p[j],b=p[j===0?1:j-1],u=unit(sub(a,b));if(D(a,b)>.5)ends.push({i,j,a,u})}}
  let candidates=[];for(const e of ends){
   if(ss.some(s=>s.i!==e.i&&closest(e.a,s.a,s.b).d<eps))continue;
   for(const s of ss){if(s.i===e.i)continue;const v=sub(s.b,s.a),den=cross(e.u,v);if(Math.abs(den)<D(s.a,s.b)*.12)continue;let r=sub(s.a,e.a),t=cross(r,v)/den,z=cross(r,e.u)/den;if(t<.1||t>maxGap||z<0||z>1)continue;let p=plus(e.a,e.u,t);if(!evidence(e.a,p))continue;candidates.push({e,p,score:t});}
   for(const z of ends){if(z.i<=e.i)continue;let den=cross(e.u,z.u);if(Math.abs(den)<.15)continue;let r=sub(z.a,e.a),t=cross(r,z.u)/den,k=cross(r,e.u)/den;if(t<.1||k<.1||t>maxGap||k>maxGap)continue;let p=plus(e.a,e.u,t);if(evidence(e.a,p)&&evidence(z.a,p))candidates.push({e,z,p,score:t+k+.15});}
  }
  candidates.sort((a,b)=>a.score-b.score);let used=new Set();for(const c of candidates){if(joined>=180)break;const keys=[c.e,c.z].filter(Boolean).map(e=>e.i+':'+e.j);if(keys.some(k=>used.has(k)))continue;
   for(const e of [c.e,c.z].filter(Boolean)){let v=paths[e.i],p=v.p;if(v.curved&&p.length>2){if(e.j===0)p.unshift(c.p);else p.push(c.p)}else p[e.j===0?0:p.length-1]=c.p;}
   keys.forEach(k=>used.add(k));joined++;
  }if(!used.size)break;
 }
 return{paths,joined,recovered,maxGap};
}
// Noded planar arrangement: split intersections and collinear overlaps,
// remove bridges, then trace bounded faces. Faces are *candidates*, not patterns.
export function digital66Topology(paths,refPixels=100){
 const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),dot=(a,b)=>a.x*b.x+a.y*b.y,cross=(a,b)=>a.x*b.y-a.y*b.x,area=p=>p.reduce((s,a,i)=>s+cross(a,p[(i+1)%p.length]),0)/2;
 const seg=[];for(const v of paths){if(!v.p?.length)continue;for(let i=0;i<v.p.length-(v.closed?0:1);i++){let a=v.p[i],b=v.p[(i+1)%v.p.length];if(D(a,b)<.05)continue;seg.push({a,b,x:Math.min(a.x,b.x),X:Math.max(a.x,b.x),y:Math.min(a.y,b.y),Y:Math.max(a.y,b.y),t:[0,1]});}}
 if(seg.length>1800)return {faces:[],nodes:[],limited:true};
 const eps=1e-7;seg.sort((a,b)=>a.x-b.x);for(let i=0;i<seg.length;i++){let a=seg[i],u=sub(a.b,a.a),l=dot(u,u);for(let j=i+1;j<seg.length&&seg[j].x<=a.X+eps;j++){let b=seg[j];if(a.y>b.Y+eps||b.y>a.Y+eps)continue;let v=sub(b.b,b.a),den=cross(u,v),r=sub(b.a,a.a);if(Math.abs(den)>eps){let t=cross(r,v)/den,z=cross(r,u)/den;if(t>=-eps&&t<=1+eps&&z>=-eps&&z<=1+eps){a.t.push(Math.max(0,Math.min(1,t)));b.t.push(Math.max(0,Math.min(1,z)))}}else if(Math.abs(cross(r,u))/Math.sqrt(l)<eps){let z=dot(v,v);for(const p of [b.a,b.b]){let t=dot(sub(p,a.a),u)/l;if(t>0&&t<1)a.t.push(t)}for(const p of [a.a,a.b]){let t=dot(sub(p,b.a),v)/z;if(t>0&&t<1)b.t.push(t)}}}}
 const nodes=[],lookup=new Map(),adj=[],edges=new Map(),tol=.0001;
 function node(p){let x=Math.round(p.x/tol),y=Math.round(p.y/tol);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){let n=lookup.get((x+i)+','+(y+j));if(n!==undefined&&D(nodes[n],p)<=tol)return n}let i=nodes.length;nodes.push(p);lookup.set(x+','+y,i);adj.push([]);return i}
 const key=(a,b)=>a<b?a+':'+b:b+':'+a;
 for(const s of seg){let t=s.t.sort((a,b)=>a-b),u=sub(s.b,s.a);for(let i=1;i<t.length;i++){if(t[i]-t[i-1]<eps)continue;let p=t[i-1],q=t[i],a=node({x:s.a.x+p*u.x,y:s.a.y+p*u.y}),b=node({x:s.a.x+q*u.x,y:s.a.y+q*u.y}),k=key(a,b);if(a!==b&&!edges.has(k)){edges.set(k,[a,b]);adj[a].push(b);adj[b].push(a)}}}
 if(edges.size>6000)return {faces:[],nodes:[],limited:true};
 // Tarjan bridges: exclude tails (grainlines and incomplete strokes cannot close a face).
 const time=new Int32Array(nodes.length),low=new Int32Array(nodes.length),bridges=new Set();let clock=0;function dfs(a,parent){time[a]=low[a]=++clock;for(const b of adj[a]){if(b===parent)continue;if(!time[b]){dfs(b,a);low[a]=Math.min(low[a],low[b]);if(low[b]>time[a])bridges.add(key(a,b))}else low[a]=Math.min(low[a],time[b])}}
 if(nodes.length>3000)return {faces:[],nodes:[],limited:true};for(let a=0;a<nodes.length;a++)if(!time[a])dfs(a,-1);
 for(let i=0;i<adj.length;i++){let p=nodes[i];adj[i]=adj[i].filter(j=>!bridges.has(key(i,j))).sort((a,b)=>Math.atan2(nodes[a].y-p.y,nodes[a].x-p.x)-Math.atan2(nodes[b].y-p.y,nodes[b].x-p.x))}
 let faces=[],visited=new Set(),min=Math.max(9,(refPixels*.075)**2);
 for(let a=0;a<adj.length;a++)for(let b of adj[a]){let start=a+'>'+b;if(visited.has(start))continue;let cycle=[],u=a,v=b,closed=false;for(let n=0;n<=edges.size*2;n++){let k=u+'>'+v;if(visited.has(k)){closed=k===start;break}visited.add(k);cycle.push(u);let w=adj[v],i=w.indexOf(u);if(i<0||w.length<2)break;let next=w[(i+w.length-1)%w.length];u=v;v=next}if(!closed||cycle.length<3||new Set(cycle).size!==cycle.length)continue;let p=cycle.map(i=>nodes[i]),A=area(p);if(A<min)continue;faces.push({ids:cycle,p,area:A});}
 // A disconnected closed inner loop is itself a separate candidate; never
 // auto-label a containing face as a garment. Candidate choice remains explicit.
 faces.sort((a,b)=>b.area-a.area);return{nodes,faces:faces.slice(0,100),limited:faces.length>100,openEdges:bridges.size};
}
export function digital66Merge(topology,selected){
 const key=(a,b)=>a+':'+b,edges=new Map();for(const i of selected){const f=topology.faces[i];if(!f)return null;for(let j=0;j<f.ids.length;j++){let a=f.ids[j],b=f.ids[(j+1)%f.ids.length],k=key(b,a);if(edges.has(k))edges.delete(k);else edges.set(key(a,b),[a,b])}}
 if(edges.size<3)return null;const next=new Map(),prev=new Set();for(const [a,b] of edges.values()){if(next.has(a)||prev.has(b))return null;next.set(a,b);prev.add(b)}
 let a=next.keys().next().value,start=a,p=[];do{if(!next.has(a)||p.length>edges.size)return null;p.push(topology.nodes[a]);a=next.get(a)}while(a!==start);if(p.length!==edges.size)return null;return p;
}

export function patchDigitizationExtraction66(html){
 const rep=(a,b)=>{if(html.split(a).length!==2)throw Error('Extracción 66: '+a.slice(0,100));html=html.replace(a,b)};
 const funcs=[digital66Settings,digital66Repair,digital66Topology,digital66Merge].map(f=>f.toString()).join('\n');
 rep("function digital41Vectorize(rgba,w,h,reference,sensitivity=55,preferred='auto',multiAllowed64=true){",funcs+"\nfunction digital41Vectorize(rgba,w,h,reference,sensitivity=55,preferred='auto',multiAllowed64=true,options66={}){\n const extraction66=digital66Settings(options66);");
 // Independent drafting-plane search, never export the rectangular search ROI.
 rep(" if(!chosen)return {reason:'none'};\n if(source.found[1]?.area>chosen.area*.18){",` const scanPlane66=extraction66.draft;
 if(scanPlane66){const pad=Math.max(8,Math.round(Math.min(w,h)*.009));chosen={x0:pad,y0:pad,X:w-pad-1,Y:h-pad-1,area:(w-2*pad)*(h-2*pad),fill:1};kind='drawn';source={found:[chosen]};}
 if(!chosen)return {reason:'none'};
 if(!scanPlane66&&source.found[1]?.area>chosen.area*.18){`);
 rep('sensitivity,kind,false);','sensitivity,kind,false,extraction66);');
 rep('let mask=new Uint8Array(n);for(let i=0;i<n;i++)if(source.ids[i]===chosen.id)mask[i]=1;','let mask=new Uint8Array(n);if(scanPlane66){for(let y=chosen.y0;y<=chosen.Y;y++)for(let x=chosen.x0;x<=chosen.X;x++)if(!blocked[y*w+x])mask[y*w+x]=1}else for(let i=0;i<n;i++)if(source.ids[i]===chosen.id)mask[i]=1;');
 rep("if(kind==='drawn')mask=filled(mask);\n if(kind==='drawn'){","if(kind==='drawn'&&!scanPlane66)mask=filled(mask);\n if(kind==='drawn'&&!scanPlane66){");
 rep("if(outline.length<12||best<chosen.area*.8)return {reason:'none'};\n if(kind==='drawn'){","if(outline.length<12||best<chosen.area*.8)return {reason:'none'};\n if(kind==='drawn'&&!scanPlane66){");
 rep("if(kind==='drawn'&&outline.length<=260){const corrected=repairDrawnOutline", "if(kind==='drawn'&&!scanPlane66&&outline.length<=260){const corrected=repairDrawnOutline");
 // Preserve existing single-piece processing exactly. Draft processing receives
 // a raster-evidence-based endpoint repair plus a planar graph of actual strokes.
 rep("if(kind==='drawn'&&vectors.length>110&&tracks.length>=12){","if(kind==='drawn'&&(scanPlane66||vectors.length>110&&tracks.length>=12)){");
 rep("  if(p.length>=8)return {reason:'ok',kind:'drawn',outline:[],outlines64:[],draft64:true,paths:p,enhanced,limited:true,inkCount,excludedLabels,annotationRegions};",`  if(p.length>=2&&(scanPlane66||p.length>=8)){
   const repaired=digital66Repair(p,rawVectors,refPixels,verifyReliefStroke,extraction66),topology66=digital66Topology(repaired.paths,refPixels);
   return {reason:'ok',kind:'drawn',outline:[],outlines64:[],draft64:true,paths:repaired.paths,enhanced,limited:true,inkCount,excludedLabels,annotationRegions,topology66,repair66:{joined:repaired.joined,recovered:repaired.recovered}};
  }
  if(scanPlane66)return {reason:'none'};`);
 // The default single-piece path is untouched; manual recovery may also
 // repair its internal junctions, with its outline kept as a closed anchor.
 rep(" return {reason:'ok',kind,outline,paths:vectors,enhanced,limited,inkCount,strokeInset,excludedLabels,annotationRegions};",` if(kind==='drawn'&&(extraction66.continuity!=='normal'||extraction66.detail==='more')){const dots=vectors.filter(v=>v.p.length===1),original=vectors.filter(v=>v.p.length>=2),anchor={p:outline,closed:true,curved:false},repair=digital66Repair([anchor,...original],rawVectors,refPixels,verifyReliefStroke,extraction66),within=v=>v.p.every(q=>inside(outline,q.x,q.y)||outline.some((a,i)=>{let b=outline[(i+1)%outline.length],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(q.x-a.x-t*dx,q.y-a.y-t*dy)<.25}));vectors=repair.paths.slice(1).flatMap((v,i)=>within(v)?[v]:original[i]?[original[i]]:[]).concat(dots);}
 return {reason:'ok',kind,outline,paths:vectors,enhanced,limited,inkCount,strokeInset,excludedLabels,annotationRegions};`);
 // Explicitly pass settings through the raster worker and recursive fallback.
 rep('async function digital41ScanImage(image,ref,sensitivity,preferred,onWorker,maxSize=1800,allowRepair=true){','async function digital41ScanImage(image,ref,sensitivity,preferred,onWorker,maxSize=1800,allowRepair=true,options66={}){');
 rep("digital64Draft.toString()+';'+digital41Vectorize.toString()", "digital64Draft.toString()+';'+digital66Settings.toString()+';'+digital66Repair.toString()+';'+digital66Topology.toString()+';'+digital41Vectorize.toString()");
 rep('a.w,a.h,a.ref,a.sensitivity,a.preferred);if(a.geometryOnly)','a.w,a.h,a.ref,a.sensitivity,a.preferred,true,a.options66);if(a.geometryOnly)');
 rep('w,h,ref:r,sensitivity,preferred,geometryOnly:!allowRepair','w,h,ref:r,sensitivity,preferred,options66,geometryOnly:!allowRepair');
 rep('digital41Vectorize(rgba,w,h,r,sensitivity,preferred)}','digital41Vectorize(rgba,w,h,r,sensitivity,preferred,true,options66)}');
 rep('if(result.outlines64)result.outlines64=result.outlines64.map(p=>p.map(map));result.paths=', 'if(result.outlines64)result.outlines64=result.outlines64.map(p=>p.map(map));if(result.topology66){result.topology66.nodes=result.topology66.nodes.map(map);for(const f of result.topology66.faces)f.p=f.ids.map(i=>result.topology66.nodes[i])}result.paths=');
 rep('digital41ScanImage(image,ref,55,preferred,onWorker,1600,false)','(options66.continuity&&options66.continuity!==\"normal\"||options66.detail===\"more\"||options66.draft?digital41ScanImage(image,ref,55,preferred,onWorker,1600,false,options66):digital41ScanImage(image,ref,55,preferred,onWorker,1600,false))');
 // Visible extraction controls, using the existing dialog theme and localizer.
 const old='<details id="d34detectSettings"><summary>Ajustes opcionales de detección</summary><div class="d34gap"><label for="d34preferred">Tipo de imagen</label><select id="d34preferred"><option value="auto">Reconocer automáticamente</option><option value="paper">Molde recortado</option><option value="drawn">Contorno dibujado sobre papel</option></select><label for="d34sensitivity">Sensibilidad de tinta</label><select id="d34sensitivity"><option value="55">Sensibilidad normal</option><option value="80">Trazos tenues o a lápiz</option><option value="30">Imagen con mucho ruido</option></select><button id="d34retry">Repetir detección automática</button></div></details>';
 const panel='<details id="d34detectSettings" class="d34gap" open><summary>Parámetros de extracción</summary><p class="d34muted">Los ajustes automáticos protegen las medidas, las rectas y las curvas originales. Cámbialos solo si faltan trazos o hay ruido.</p><div class="d34gap"><label for="d34preferred">Tipo de imagen</label><select id="d34preferred"><option value="auto">Reconocer automáticamente</option><option value="paper">Molde recortado</option><option value="drawn">Contorno dibujado sobre papel</option><option value="draft">Plano con piezas compartidas o superpuestas</option></select><label for="d34sensitivity">Sensibilidad de tinta</label><select id="d34sensitivity"><option value="55">Sensibilidad normal</option><option value="80">Trazos tenues o a lápiz</option><option value="30">Imagen con mucho ruido</option></select><label for="d34continuity66">Recuperación de uniones</label><select id="d34continuity66"><option value="normal">Equilibrada (recomendada)</option><option value="strict">Conservadora</option><option value="more">Reforzada (solo con evidencia)</option></select><label for="d34detail66">Detalles pequeños</label><select id="d34detail66"><option value="normal">Protección automática</option><option value="more">Recuperar detalles conectados</option></select><p id="d34settingsNote66" class="d34muted" role="status"></p><button id="d34retry" class="d34primary">Aplicar parámetros y volver a extraer</button><button id="d34reset66">Restablecer parámetros</button></div></details><section id="d34topology66" class="d34panel d34gap" hidden><h3>Extracción de piezas del plano</h3><p id="d34topologyInfo66" class="d34muted"></p><p>Selecciona en la vista previa las zonas contiguas que forman una pieza. Confirma la pieza y repite si hay otras. No necesitas marcar vértices.</p><button id="d34select66" aria-pressed="false">Seleccionar zonas en la vista previa</button><label for="d34face66">Zona detectada</label><select id="d34face66"></select><button id="d34toggle66">Seleccionar o quitar zona</button><p id="d34selection66" class="d34status" role="status" aria-live="polite"></p><div class="d34two"><button id="d34confirm66" class="d34primary">Confirmar pieza</button><button id="d34clear66">Limpiar selección</button></div><div id="d34pieces66" class="d34gap"></div><p class="d34muted">Las zonas son propuestas geométricas, no piezas verificadas. Si falta una unión, ajusta los parámetros; los trazos originales se conservan.</p></section>';
 rep(old,panel);
 // More room for the new section without changing the preview size/grid.
 rep("let draft64=false,outlines64=null;let snapped59", "let draft64=false,outlines64=null;let topology66=null,selected66=new Set(),pieces66=[],selectMode66=false,lastSettings66='',faceKey66='',topologyNote66='',topologyResult66=null;let snapped59");
 // Keep the normal auto-calibration path. Settings do not change ref or H.
 rep("function canNext(){if(busy)return false;if(step===1)return calibrated();if(step===2)return valid&&!ocrBusy&&!!quality?.ok&&!!el('name').value.trim();return false}", `function settings66(){return {preferred:el('preferred').value,sensitivity:Number(el('sensitivity').value),continuity:el('continuity66').value,detail:el('detail66').value}}
 function settingsKey66(){return JSON.stringify(settings66())}
 function canNext(){if(busy)return false;if(step===1)return calibrated();if(step===2)return valid&&!ocrBusy&&!!quality?.ok&&!!el('name').value.trim()&&lastSettings66===settingsKey66();return false}
 function resetSelection66(){topology66=null;selected66.clear();pieces66=[];selectMode66=false;faceKey66='';topologyNote66='';topologyResult66=null}
 function updatePieces66(){outlines64=pieces66.map(p=>p.p);draft64=true;dirty=true;resultInfo=pieces66.length?'Piezas seleccionadas. Verifica sus contornos y añade al plano.':'Se conservaron los trazos de construcción. Extrae las piezas en el plano cuando sus contornos estén verificados.';warning=!pieces66.length;schedule()}
 function toggleFace66(i){if(busy||!topology66?.faces[i])return;if(selected66.has(i))selected66.delete(i);else selected66.add(i);if(el('face66'))el('face66').value=String(i);topologyNote66='';schedule()}
 function confirmPiece66(){if(busy||!topology66||!selected66.size)return;const p=digital66Merge(topology66,[...selected66]);if(!p||!validPoly(p.map(H))){topologyNote66='Las zonas deben formar un único contorno cerrado, sin cruces ni agujeros.';schedule();return}const key=[...selected66].sort((a,b)=>a-b).join(',');if(pieces66.some(v=>v.key===key)){topologyNote66='Esta pieza ya está confirmada.';schedule();return}pieces66.push({key,p});selected66.clear();topologyNote66='Pieza confirmada. Puedes seleccionar otra.';updatePieces66()}
 function refreshTopology66(){const enabled=step===2&&!!topology66,host=el('topology66');host.hidden=!enabled;el('select66').setAttribute('aria-pressed',String(selectMode66));el('select66').textContent=T(selectMode66?'Terminar selección de zonas':'Seleccionar zonas en la vista previa');if(!enabled)return;
  const info=T('Zonas cerradas detectadas')+': '+topology66.faces.length+' · '+T('Piezas confirmadas')+': '+pieces66.length+(topologyResult66?.joined?' · '+T('Uniones recuperadas')+': '+topologyResult66.joined:'');if(el('topologyInfo66').textContent!==info)el('topologyInfo66').textContent=info;
  const key=JSON.stringify([topology66.faces.length,ref,quality?.outputFactor,quality?.checks]);if(faceKey66!==key){faceKey66=key;let options=document.createDocumentFragment();for(let i=0;i<topology66.faces.length;i++){const f=topology66.faces[i],p=f.p.map(H),a=Math.abs(p.reduce((s,v,j)=>s+v.x*p[(j+1)%p.length].y-v.y*p[(j+1)%p.length].x,0)/2),o=document.createElement('option');o.value=i;o.textContent=T('Zona')+' '+(i+1)+' · '+a.toFixed(2)+' cm²';options.append(o)}el('face66').replaceChildren(options)}
  let s=topology66.faces.length?T('Zonas seleccionadas')+': '+selected66.size+(topologyNote66?' · '+T(topologyNote66):''):T('Todavía no hay zonas cerradas. Ajusta los parámetros o conserva los trazos editables.');if(el('selection66').textContent!==s)el('selection66').textContent=s;el('confirm66').disabled=busy||!selected66.size;el('clear66').disabled=busy||!selected66.size;el('toggle66').disabled=busy||!topology66.faces.length;el('select66').disabled=busy||!topology66.faces.length;el('face66').disabled=busy||!topology66.faces.length;
  let container=el('pieces66'),stamp=pieces66.map(v=>v.key).join('|')+';'+busy;if(container.dataset.stamp!==stamp){container.dataset.stamp=stamp;container.replaceChildren();pieces66.forEach((v,i)=>{let row=document.createElement('div'),b=document.createElement('button'),label=document.createElement('span');row.className='d34row';label.textContent=T('Pieza')+' '+(i+1);b.textContent=T('Quitar pieza');b.disabled=busy;b.onclick=()=>{pieces66.splice(i,1);updatePieces66()};row.append(label,b);container.append(row)})}
 }`);
 rep("el('next').textContent=T(step===2?'Añadir patrón al plano':'Digitalizar automáticamente');","el('next').textContent=T(step===2?(draft64?(pieces66.length?'Añadir piezas al plano':'Añadir trazos al plano'):'Añadir patrón al plano'):'Digitalizar automáticamente');");
 rep("for(const k of ['rw','rh','sourceScale','custom','convert','known','preferred','sensitivity'])el(k).disabled=busy;","for(const k of ['rw','rh','sourceScale','custom','convert','known','preferred','sensitivity','continuity66','detail66','reset66'])el(k).disabled=busy;const note=lastSettings66&&lastSettings66!==settingsKey66()?T('Aplica los cambios para actualizar la vista previa.') : '';if(el('settingsNote66').textContent!==note)el('settingsNote66').textContent=note;refreshTopology66();");
 rep("function load(c,file){outlines64=null;draft64=false;","function load(c,file){resetSelection66();lastSettings66='';outlines64=null;draft64=false;");
 rep("el('sensitivity').value='55';el('detectSettings').open=false;","el('sensitivity').value='55';el('continuity66').value='normal';el('detail66').value='normal';el('detectSettings').open=true;");
 rep("const token=++session,key=JSON.stringify([ref,el('preferred').value,el('sensitivity').value]);", "const token=++session,params66=settings66(),key=JSON.stringify([ref,params66]);");
 rep("let v=!force&&vectorCache?.key===key?vectorCache.result:await digital41ScanImage(image,ref,+el('sensitivity').value,el('preferred').value,w=>activeWorker=w);if(disposed||token!==session)return;",`let v=!force&&vectorCache?.key===key?vectorCache.result:await digital41ScanImage(image,ref,params66.sensitivity,params66.preferred==='draft'?'drawn':params66.preferred,w=>activeWorker=w,1800,true,{...params66,draft:params66.preferred==='draft'});if(disposed||token!==session)return;
   // Only a failed automatic search triggers a bounded independent whole-plane pass.
   if(v.reason!=='ok'&&params66.preferred==='auto'&&['none','partial','ambiguous'].includes(v.reason)&&!disposed&&token===session){status('Buscando trazos de construcción en todo el plano…');v=await digital41ScanImage(image,ref,Math.max(65,params66.sensitivity),'drawn',w=>activeWorker=w,1600,true,{...params66,draft:true});if(disposed||token!==session)return;}
   lastSettings66=settingsKey66();resetSelection66();if(v.topology66){topology66=v.topology66;topologyResult66=v.repair66;}`);
 rep("contour=[];marks=[];closed=false;enhanced=null;dirty=true;warning=true;resultInfo=errorText(e)","resetSelection66();outlines64=null;draft64=false;contour=[];marks=[];closed=false;enhanced=null;dirty=true;warning=true;resultInfo=errorText(e)");
 rep("el('detectSettings').open=warning&&!closed;state();", "el('detectSettings').open=warning||!closed||draft64;state();");
 // Candidate surfaces are previews only until explicitly confirmed.
 rep("else line(g,dim.p.map(to),true,'#71e1f1','#23516b',2);for(const m of mappedMarks)",`else line(g,dim.p.map(to),true,'#71e1f1','#23516b',2);if(topology66&&selected66.size){for(let i=0;i<topology66.faces.length;i++){const f=topology66.faces[i],chosen=selected66.has(i);if(chosen)line(g,f.p.map(H).map(to),true,'#ffe299','#edb54755',2);}}for(const m of mappedMarks)`);
 rep("preview.onpointerdown=e=>{pan={canvas:preview,x:e.clientX,y:e.clientY};", "preview.onpointerdown=e=>{if(selectMode66&&!busy&&topology66&&pv&&e.button===0&&!e.shiftKey){const c=canvasPoint(preview,e),q={x:(c.x-pv.ox)/pv.z,y:(pv.oy-c.y)/pv.z};const matches=topology66.faces.flatMap((f,i)=>w40Inside(q,f.p.map(H))?[i]:[]);if(matches.length){toggleFace66(matches.at(-1));e.preventDefault();return}}pan={canvas:preview,x:e.clientX,y:e.clientY};");
 rep("el('retry').onclick=()=>vectorize(true);",`el('retry').onclick=()=>{if(pieces66.length&&!confirm(T('Volver a extraer sustituirá las piezas confirmadas en esta vista previa. ¿Continuar?')))return;vectorize(true)};el('reset66').onclick=()=>{el('preferred').value='auto';el('sensitivity').value='55';el('continuity66').value='normal';el('detail66').value='normal';state()};for(const k of ['preferred','sensitivity','continuity66','detail66'])el(k).onchange=state;el('select66').onclick=()=>{selectMode66=!selectMode66;preview.style.cursor=selectMode66?'crosshair':'grab';schedule()};el('toggle66').onclick=()=>toggleFace66(Number(el('face66').value));el('clear66').onclick=()=>{selected66.clear();topologyNote66='';schedule()};el('confirm66').onclick=confirmPiece66;`);
 // The graph is never used as a hidden automatic cutting contour. Keep original
 // paths as editable construction, even after optional face confirmation.
 const i18n66={
 'Parámetros de extracción':['Extraction parameters','Paramètres d’extraction','Parâmetros de extração','Extraktionsparameter','Parametri di estrazione'],
 'Los ajustes automáticos protegen las medidas, las rectas y las curvas originales. Cámbialos solo si faltan trazos o hay ruido.':['Automatic settings protect original measurements, straight lines and curves. Change them only if strokes are missing or noisy.','Les réglages automatiques préservent les mesures, les droites et les courbes d’origine. Modifiez-les uniquement si des tracés manquent ou si l’image est bruitée.','Os ajustes automáticos protegem as medidas, retas e curvas originais. Altere-os apenas se faltarem traços ou houver ruído.','Die automatischen Einstellungen schützen Originalmaße, Geraden und Kurven. Ändern Sie diese nur bei fehlenden Linien oder Bildrauschen.','Le impostazioni automatiche proteggono le misure, le rette e le curve originali. Modificale solo in presenza di tratti mancanti o disturbi.'],
 'Plano con piezas compartidas o superpuestas':['Draft with shared or overlapping pieces','Plan avec pièces communes ou superposées','Plano com peças compartilhadas ou sobrepostas','Zeichenfläche mit gemeinsamen oder überlappenden Schnittteilen','Piano con pezzi condivisi o sovrapposti'],
 'Recuperación de uniones':['Junction recovery','Récupération des jonctions','Recuperação de junções','Wiederherstellung von Verbindungen','Recupero delle giunzioni'],
 'Equilibrada (recomendada)':['Balanced (recommended)','Équilibrée (recommandée)','Equilibrada (recomendada)','Ausgewogen (empfohlen)','Bilanciata (consigliata)'],
 'Conservadora':['Conservative','Conservatrice','Conservadora','Konservativ','Conservativa'],
 'Reforzada (solo con evidencia)':['Enhanced (evidence required)','Renforcée (avec preuve visuelle)','Reforçada (somente com evidência)','Verstärkt (nur mit Bildnachweis)','Rafforzata (solo con evidenza)'],
 'Detalles pequeños':['Small details','Petits détails','Pequenos detalhes','Kleine Details','Piccoli dettagli'],
 'Protección automática':['Automatic protection','Protection automatique','Proteção automática','Automatischer Schutz','Protezione automatica'],
 'Recuperar detalles conectados':['Recover connected details','Récupérer les détails reliés','Recuperar detalhes conectados','Verbundene Details wiederherstellen','Recupera dettagli collegati'],
 'Aplicar parámetros y volver a extraer':['Apply parameters and extract again','Appliquer les paramètres et relancer l’extraction','Aplicar parâmetros e extrair novamente','Parameter anwenden und erneut extrahieren','Applica i parametri ed estrai di nuovo'],
 'Restablecer parámetros':['Reset parameters','Réinitialiser les paramètres','Restaurar parâmetros','Parameter zurücksetzen','Ripristina parametri'],
 'Extracción de piezas del plano':['Extract pieces from the draft','Extraction des pièces du plan','Extração de peças do plano','Schnittteile aus der Zeichnung extrahieren','Estrazione dei pezzi dal piano'],
 'Selecciona en la vista previa las zonas contiguas que forman una pieza. Confirma la pieza y repite si hay otras. No necesitas marcar vértices.':['Select adjacent regions in the preview that form one piece. Confirm the piece and repeat for others. No vertices need to be marked.','Sélectionnez dans l’aperçu les zones contiguës formant une pièce. Confirmez-la et répétez pour les autres. Aucun sommet à marquer.','Selecione na prévia as zonas contíguas que formam uma peça. Confirme e repita para as demais. Não é preciso marcar vértices.','Wählen Sie in der Vorschau zusammenhängende Bereiche für ein Schnittteil. Bestätigen Sie es und wiederholen Sie dies für weitere Teile. Keine Eckpunkte markieren.','Seleziona nell’anteprima le zone contigue che formano un pezzo. Conferma e ripeti per le altre. Non occorre segnare i vertici.'],
 'Seleccionar zonas en la vista previa':['Select regions in preview','Sélectionner les zones dans l’aperçu','Selecionar zonas na prévia','Bereiche in der Vorschau auswählen','Seleziona zone nell’anteprima'],
 'Terminar selección de zonas':['Finish selecting regions','Terminer la sélection des zones','Concluir seleção de zonas','Bereichsauswahl beenden','Termina selezione zone'],
 'Zona detectada':['Detected region','Zone détectée','Zona detectada','Erkannter Bereich','Zona rilevata'],
 'Seleccionar o quitar zona':['Select or remove region','Sélectionner ou retirer la zone','Selecionar ou remover zona','Bereich auswählen oder entfernen','Seleziona o rimuovi zona'],
 'Confirmar pieza':['Confirm piece','Confirmer la pièce','Confirmar peça','Schnittteil bestätigen','Conferma pezzo'],
 'Limpiar selección':['Clear selection','Effacer la sélection','Limpar seleção','Auswahl löschen','Cancella selezione'],
 'Las zonas son propuestas geométricas, no piezas verificadas. Si falta una unión, ajusta los parámetros; los trazos originales se conservan.':['Regions are geometric suggestions, not verified pieces. If a junction is missing, adjust the parameters; original strokes are retained.','Les zones sont des propositions géométriques, pas des pièces vérifiées. Si une jonction manque, ajustez les paramètres ; les tracés d’origine sont conservés.','As zonas são propostas geométricas, não peças verificadas. Se faltar uma junção, ajuste os parâmetros; os traços originais são preservados.','Bereiche sind geometrische Vorschläge, keine geprüften Schnittteile. Fehlt eine Verbindung, passen Sie die Parameter an. Ursprüngliche Linien bleiben erhalten.','Le zone sono proposte geometriche, non pezzi verificati. Se manca una giunzione, regola i parametri; i tratti originali vengono conservati.'],
 'Piezas seleccionadas. Verifica sus contornos y añade al plano.':['Pieces selected. Check their outlines and add them to the drafting plane.','Pièces sélectionnées. Vérifiez leurs contours et ajoutez-les au plan.','Peças selecionadas. Verifique os contornos e adicione ao plano.','Schnittteile ausgewählt. Prüfen Sie ihre Konturen und fügen Sie sie zur Zeichenfläche hinzu.','Pezzi selezionati. Verifica i contorni e aggiungili al piano.'],
 'Las zonas deben formar un único contorno cerrado, sin cruces ni agujeros.':['Regions must form one closed outline, without crossings or holes.','Les zones doivent former un contour fermé unique, sans croisements ni trous.','As zonas devem formar um único contorno fechado, sem cruzamentos ou furos.','Die Bereiche müssen eine einzige geschlossene Kontur ohne Kreuzungen oder Löcher bilden.','Le zone devono formare un unico contorno chiuso, senza incroci né fori.'],
 'Esta pieza ya está confirmada.':['This piece has already been confirmed.','Cette pièce est déjà confirmée.','Esta peça já foi confirmada.','Dieses Schnittteil wurde bereits bestätigt.','Questo pezzo è già stato confermato.'],
 'Pieza confirmada. Puedes seleccionar otra.':['Piece confirmed. You can select another.','Pièce confirmée. Vous pouvez en sélectionner une autre.','Peça confirmada. Você pode selecionar outra.','Schnittteil bestätigt. Sie können ein weiteres auswählen.','Pezzo confermato. Puoi selezionarne un altro.'],
 'Zonas cerradas detectadas':['Detected closed regions','Zones fermées détectées','Zonas fechadas detectadas','Erkannte geschlossene Bereiche','Zone chiuse rilevate'],
 'Piezas confirmadas':['Confirmed pieces','Pièces confirmées','Peças confirmadas','Bestätigte Schnittteile','Pezzi confermati'],
 'Uniones recuperadas':['Recovered junctions','Jonctions récupérées','Junções recuperadas','Wiederhergestellte Verbindungen','Giunzioni recuperate'],
 'Zona':['Region','Zone','Zona','Bereich','Zona'],
 'Zonas seleccionadas':['Selected regions','Zones sélectionnées','Zonas selecionadas','Ausgewählte Bereiche','Zone selezionate'],
 'Pieza':['Piece','Pièce','Peça','Schnittteil','Pezzo'],
 'Quitar pieza':['Remove piece','Retirer la pièce','Remover peça','Schnittteil entfernen','Rimuovi pezzo'],
 'Añadir piezas al plano':['Add pieces to the drafting plane','Ajouter les pièces au plan','Adicionar peças ao plano','Schnittteile zur Zeichenfläche hinzufügen','Aggiungi i pezzi al piano'],
 'Añadir trazos al plano':['Add strokes to the drafting plane','Ajouter les tracés au plan','Adicionar traços ao plano','Linien zur Zeichenfläche hinzufügen','Aggiungi i tratti al piano'],
 'Aplica los cambios para actualizar la vista previa.':['Apply changes to update the preview.','Appliquez les modifications pour actualiser l’aperçu.','Aplique as alterações para atualizar a prévia.','Wenden Sie die Änderungen an, um die Vorschau zu aktualisieren.','Applica le modifiche per aggiornare l’anteprima.'],
 'Buscando trazos de construcción en todo el plano…':['Searching construction lines throughout the draft…','Recherche des lignes de construction dans tout le plan…','Buscando linhas de construção em todo o plano…','Konstruktionslinien in der gesamten Zeichnung werden gesucht…','Ricerca delle linee di costruzione in tutto il piano…'],
 'Todavía no hay zonas cerradas. Ajusta los parámetros o conserva los trazos editables.':['No closed regions yet. Adjust the parameters or retain editable strokes.','Aucune zone fermée pour le moment. Ajustez les paramètres ou conservez les tracés modifiables.','Ainda não há zonas fechadas. Ajuste os parâmetros ou preserve os traços editáveis.','Noch keine geschlossenen Bereiche. Passen Sie die Parameter an oder behalten Sie editierbare Linien.','Non ci sono ancora zone chiuse. Regola i parametri o conserva i tratti modificabili.'],
 'Volver a extraer sustituirá las piezas confirmadas en esta vista previa. ¿Continuar?':['Extracting again will replace confirmed pieces in this preview. Continue?','Relancer l’extraction remplacera les pièces confirmées dans cet aperçu. Continuer ?','Extrair novamente substituirá as peças confirmadas nesta prévia. Continuar?','Eine erneute Extraktion ersetzt bestätigte Schnittteile in dieser Vorschau. Fortfahren?','Una nuova estrazione sostituirà i pezzi confermati in questa anteprima. Continuare?']
 };
 const prefix='const dict=Object.assign({"Se conservaron los trazos de construcción.';const i=html.indexOf(prefix);if(i<0)throw Error('Extracción 66: diccionario');html=html.slice(0,i)+html.slice(i).replace('const dict=Object.assign({','const dict=Object.assign('+JSON.stringify(i18n66)+',{');
 return html;
}
