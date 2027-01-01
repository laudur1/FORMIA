// Shared grading schedule is part of the saved plane, not account-local storage.
// Contour, internal-node rules and actual positions remain owned by each piece.
const linked61=String.raw`
function gradeColor61(o){return customStroke(o)||planeDefaultStroke20[o.layer]||'#eef7ff'}
function gradeNameKey61(n){return String(n??'').trim().toLowerCase()}
function gradeColorKey61(c){return String(c??'').toLowerCase()}
function gradeRows61(table){const rows=Array.isArray(table?.targets)?table.targets.map((t,i,a)=>({...t,side:Number.isFinite(t.side)&&t.side!==0?t.side:(i<Math.floor(a.length/2)?i-Math.floor(a.length/2):i-Math.floor(a.length/2)+1)})):[],sm=rows.filter(t=>+t.side<0),lg=rows.filter(t=>+t.side>=0);return [...sm.map((t,i)=>({...t,side:i-sm.length})),...lg.map((t,i)=>({...t,side:i+1}))]}
function gradePalette61(used,preferred){
 if(/^#[0-9a-f]{6}$/i.test(preferred||'')&&!used.has(gradeColorKey61(preferred)))return preferred;
 for(const color of ['#7BC62D','#F4CF21','#B9B9B9','#E462C7','#F28B2A','#15A572','#8247D1','#D04E3A','#2A8FB5','#1F76D2'])if(!used.has(gradeColorKey61(color)))return color;
 for(let i=0;i<16777216;i++){const c='#'+((i*2654435761>>>0)&0xffffff).toString(16).padStart(6,'0');if(!used.has(c))return c}
}
function gradeCatalogRead61(scene,base,defaults){
 const roots=scene.filter(o=>o.t==='pattern'&&o.grade58Source==null);
 const owner=roots.find(o=>o.gradeCatalog61?.targets?.length)||roots.find(o=>o.grade58Table?.targets?.length);
 const primary=owner?.gradeCatalog61||owner?.grade58Table||base.grade58Table||defaults;
 const baseName=String(primary.base||base.size||defaults.base||'M'),baseColor=primary.baseColor||gradeColor61(owner||base);
 const names=new Set([gradeNameKey61(baseName)]),colors=new Set([gradeColorKey61(baseColor)]),rowBySide=new Map(),slots=new Set();
 function add(t){
  if(rowBySide.has(t.side))return;
  let name=String(t.name||('T'+t.side)).trim(),key=gradeNameKey61(name);
  if(names.has(key)){const label=name;let n=1;do{name=label+' ('+t.side+(n>1?':'+n:'')+')';key=gradeNameKey61(name);n++}while(names.has(key))}
  let slot=t.slot61||'rank:'+t.side;while(slots.has(slot))slot+=':';
  let color=gradePalette61(colors,t.color);colors.add(gradeColorKey61(color));names.add(key);slots.add(slot);rowBySide.set(t.side,{name,color,side:t.side,slot61:slot})
 }
 for(const t of gradeRows61(primary))add(t);
 // Older projects can have more sizes on a second piece. Keep every rank;
 // never silently drop an existing generated size.
 for(const o of roots)for(const t of gradeRows61(o.grade58Table))add(t);
 return {base:baseName,baseColor,targets:[...rowBySide.values()].sort((a,b)=>a.side-b.side)}
}
function gradeMatch61(rows,catalog){
 const bySlot=new Map(rows.filter(t=>t.slot61).map(t=>[t.slot61,t])),byRank=new Map(rows.map(t=>[t.side,t])),used=new Set(),matches=new Map();
 for(const c of catalog){const old=bySlot.get(c.slot61);if(old&&!used.has(old)){matches.set(c.slot61,old);used.add(old)}}
 // Legacy tables did not have stable size IDs. Signed rank is the reliable
 // positional reference, even if a name or colour was previously mismatched.
 for(const c of catalog){if(matches.has(c.slot61))continue;const old=byRank.get(c.side);if(old&&!used.has(old)){matches.set(c.slot61,old);used.add(old)}}
 return matches
}
function gradeAlign61(base,scene,catalog,saved){
 const matches=gradeMatch61(gradeRows61(saved),catalog.targets),copies=new Set(scene.filter(o=>o.t==='pattern'&&o.grade58Source===base.id).map(o=>o.size));
 const stepRules=(steps,side)=>Object.fromEntries(Object.entries(steps||{}).map(([k,r])=>[k,Object.fromEntries(['x','y'].filter(a=>Number.isFinite(r?.[a])).map(a=>[a,r[a]*side]))]));
 return catalog.targets.map(t=>{const old=matches.get(t.slot61);return {...cp(t),rules:old?cp(old.rules||{}):stepRules(saved.steps67,t.side),internal27:old?cp(old.internal27||{}):stepRules(saved.internalSteps27,t.side),priorSize28:old&&copies.has(old.name)?old.name:null}})
}
function gradeCatalogNext61(baseName,baseColor,results){
 return {base:baseName,baseColor,targets:results.map(({t})=>({name:t.name,color:t.color,side:t.side,slot61:t.slot61||'rank:'+t.side})).sort((a,b)=>a.side-b.side)}
}
function gradeMeta61(o,name,color,renameSuffix=false){
 let n={...o,size:name,strokeColor:color};
 if(renameSuffix&&o.size!==name&&String(o.name||'').endsWith(' · '+o.size))n.name=o.name.slice(0,-(' · '+o.size).length)+' · '+name;
 if(o.industrial127)n.industrial127={...o.industrial127,size:name};return n
}
function gradeCatalogStage61(scene,active,nextTable,catalog){
 const roots=scene.filter(o=>o.t==='pattern'&&o.grade58Source==null&&(o.id===active.id||o.grade58Table));
 const rootsById=new Map(roots.map(o=>[o.id,o])),copiesByRoot=new Map(),changes=new Map(),parents=new Map();
 for(const o of scene)if(o.t==='pattern'&&o.grade58Source!=null&&rootsById.has(o.grade58Source)){if(!copiesByRoot.has(o.grade58Source))copiesByRoot.set(o.grade58Source,[]);copiesByRoot.get(o.grade58Source).push(o)}
 for(const root of roots){
  const table=root.id===active.id?nextTable:root.grade58Table,rows=gradeRows61(table),matches=gradeMatch61(rows,catalog.targets);
  const byOldName=new Map(),nextRows=[];
  for(const c of catalog.targets){const old=matches.get(c.slot61);if(!old)continue;const t={...old,...c};nextRows.push(t);byOldName.set(old.name,c)}
  // Do not manufacture or delete a sibling's geometry. Missing sizes are
  // shown in that piece's editor next time and are applied with its own rules.
  const known=new Set(matches.values());for(const t of rows)if(!known.has(t))nextRows.push(t);
  const updated={...gradeMeta61(root,catalog.base,catalog.baseColor),gradeCatalog61:catalog,grade58Table:{...table,base:catalog.base,baseColor:catalog.baseColor,targets:nextRows}};
  changes.set(root.id,updated);
  for(const o of copiesByRoot.get(root.id)||[]){const c=byOldName.get(o.size);if(!c)continue;const n=gradeMeta61(o,c.name,c.color,true);n.gradeSlot61=c.slot61;changes.set(o.id,n);if(o.size!==n.size)parents.set(o.id,{old:o,next:n})}
 }
 if(parents.size)for(const o of scene){const assoc=parents.get(o.source);if(!assoc||changes.has(o.id))continue;const {old,next}=assoc;let n=o;if(o.size===old.size){n={...o,size:next.size};gradeSizeMeta28(n,old.size,next.size)}if(o.t==='seam'&&o.name===old.name+' · Margen')n={...n,name:next.name+' · Margen'};if(n!==o)changes.set(o.id,n)}
 return scene.map(o=>changes.get(o.id)||o)
}
// A manual palette change on a graded contour is a change to the size's
// colour, never just to one copy. Non-grading colour tools are unaffected.
function gradeRecolor61(scene,picked,ink,reset=false){
 const byId=new Map(scene.filter(o=>o.t==='pattern').map(o=>[o.id,o]));
 const chosen=picked.filter(o=>o.t==='pattern'&&(o.grade58Source!=null||o.grade58Table));
 if(!chosen.length)return null;
 const first=chosen[0],root=byId.get(first.grade58Source??first.id);
 if(!root?.grade58Table)return null;
 const catalog=gradeCatalogRead61(scene,root,root.grade58Table);
 const keys=new Set();
 for(const o of chosen){const base=byId.get(o.grade58Source??o.id);if(!base?.grade58Table)continue;if(o.grade58Source==null){keys.add('base');continue}const match=gradeRows61(base.grade58Table).find(t=>t.name===o.size);if(!match)continue;const row=catalog.targets.find(t=>t.slot61===match.slot61)||catalog.targets.find(t=>t.side===match.side);if(row)keys.add(row.slot61)}
 if(!keys.size)return null;
 if(keys.size!==1)return {error:true};
 const key=[...keys][0],used=new Set(catalog.targets.filter(t=>t.slot61!==key).map(t=>gradeColorKey61(t.color)));if(key!=='base')used.add(gradeColorKey61(catalog.baseColor));
 if(reset){const t=catalog.targets.find(t=>t.slot61===key);ink=gradePalette61(used,key==='base'?'#eef7ff':({'-2':'#7BC62D','-1':'#F4CF21','1':'#B9B9B9','2':'#E462C7'})[t?.side])}
 if(used.has(gradeColorKey61(ink)))return {error:true};
 const next={...catalog,baseColor:key==='base'?ink:catalog.baseColor,targets:catalog.targets.map(t=>t.slot61===key?{...t,color:ink}:t)};
 return {items:gradeCatalogStage61(scene,root,root.grade58Table,next),patterns:new Set(chosen.map(o=>o.id))}
}
// Explicit grain changes apply to every extracted component of the active
// plane, including the original of a graded size and all existing copies.
// Keep the arrow length and local centre whenever the new orientation fits.
function grainAngle61(a){return ((Number(a)%180)+180)%180}
function grainApply61(scene,owner,mark,angle,alloc){
 if(!owner||owner.t!=='pattern'||!Number.isFinite(angle))return scene;
 angle=grainAngle61(angle);
 const pieces=new Map(scene.filter(o=>o.t==='pattern').map(o=>[o.id,o])),marks=new Map(),changed=new Map(),additions=[],removed=new Set(),grainByPiece=new Map();
 for(const g of scene)if(g.t==='grain'&&pieces.has(g.source)&&g.p?.length===2){if(!marks.has(g.source))marks.set(g.source,[]);marks.get(g.source).push(g)}
 for(const o of pieces.values()){
  if(!o.p?.length)continue;
  const own=marks.get(o.id)||[],first=o.id===owner.id&&mark?mark:own[0],L=first?dist(...first.p):0,u=P(Math.cos(angle*Math.PI/180),Math.sin(angle*Math.PI/180)),C=first?mul(add(...first.p),.5):center(o.p);
  let p=first?[sub(C,mul(u,L/2)),add(C,mul(u,L/2))]:null;
  if(!p||!grainInside78({p},o.p)){const fit=xGrain(o,angle);if(first){const mid=mul(add(...fit.p),.5),q=[sub(mid,mul(u,L/2)),add(mid,mul(u,L/2))];p=grainInside78({p:q},o.p)?q:grain169Fit(o.p,C,angle,L)}else p=fit.p}
  if(!p||!grainInside78({p},o.p))continue;
  const next={...o,grainAngle:angle,grainPlane61:angle};if(o.industrial127)next.industrial127={...o.industrial127,grainAngle:angle};changed.set(o.id,next);
  const g={...(first||{id:alloc(),t:'grain',layer:'marks',name:'Hilo · '+(o.name||o.id)}),source:o.id,p,grainRefs78:[o.id],grainSpec:{...(first?.grainSpec||{}),angle,length:dist(...p)},manualGrain78:true,grainLinked61:true};
  if(o.grade58Source!=null)g.gradeFixedGrain29=true;delete g.autoGrainV30;
  grainByPiece.set(o.id,g);if(first)changed.set(first.id,g);else additions.push(g);
  for(const other of own)if(other.id!==g.id)removed.add(other.id)
 }
 for(const [pieceId,g] of grainByPiece){const source=pieces.get(pieceId).grade58Source,origin=grainByPiece.get(source);if(source!=null&&origin)g.gradeIndustrial26={base:source,origin:origin.id,role:'mark'}}
 return scene.filter(o=>!removed.has(o.id)).map(o=>changed.get(o.id)||o).concat(additions)
}
function grainSync61(owner,mark,angle){items=grainApply61(items,owner,mark,angle,()=>id++)}
`;
export function patchGradingLinked61(html){
 const last=(old,next)=>{const i=html.lastIndexOf(old);if(i<0)throw Error('grading link anchor: '+old.slice(0,100));html=html.slice(0,i)+next+html.slice(i+old.length)};
 const one=(old,next)=>{if(html.split(old).length!==2)throw Error('grading link anchor: '+old.slice(0,130));html=html.replace(old,next)};
 // Some older grading implementations remain in the file but the final CAD
 // editor is the active one. Patch only its uniquely identified anchors.
 one('function gradeIndices210(p,ns){',linked61+'\nfunction gradeIndices210(p,ns){');
 one("function profileKey69(){return 'formia.grading.profile69:'+ (window.FORMIA_RECOVERY_SCOPE||'local');}","function profileKey69(){return 'formia.grading.profile69:'+ (window.FORMIA_RECOVERY_SCOPE||'local')+':'+(industrial127?.design156||workspaceIndex);}");
 one("let saved=clone(base.grade58Table||{base:base.size||profile69?.base||'M',targets:(profile69?.targets||[]).map(t=>({...t,rules:{},internal27:{}}))});","const catalog61=gradeCatalogRead61(items,base,{base:base.size||'M',targets:defaultTargets(base)});\n    let saved=clone(base.grade58Table||{base:catalog61.base,targets:[]});");
 one("let baseSize=String(saved.base||base.size||'M');\n    let targets=gradePriorNames28(base,normalizeTargets(saved.targets,base));","let baseSize=catalog61.base;\n    let targets=gradeAlign61(base,items,catalog61,saved);");
 one("let color=uniqueColor(targets,base);let t={name,color,side,rules:{},priorSize28:null};","let color=gradePalette61(new Set([gradeColorKey61(catalog61.baseColor),...targets.map(t=>gradeColorKey61(t.color))]));let t={name,color,side,rules:{},priorSize28:null,slot61:'rank:'+(side<0?-1-targets.filter(t=>t.side<0).length:1+targets.filter(t=>t.side>0).length)};");
 one('background:#eef7ff"></span></td><td class="sizeCell"></td>','background:${catalog61.baseColor}"></span></td><td class="sizeCell"></td>');
 one("s+=drawProduction26(baseProduction26,'#eef7ff',1.5);","s+=drawProduction26(baseProduction26,catalog61.baseColor,1.5);");
 last("const cols=new Set([String(currentStroke(base)).toLowerCase()]);","const cols=new Set([gradeColorKey61(catalog61.baseColor)]);");
 one("if(staged)nextTable=staged.table;else{for(const r of results)","if(staged)nextTable={...staged.table,targets:results.map(r=>r.t)};else{for(const r of results)");
 one("remember();gradeSizeMeta28(base,base.size,nm);base.size=nm;base.grade58Table=nextTable;items=staged.items;id=staged.id;","const shared61=gradeCatalogNext61(nm,catalog61.baseColor,results);\n        let linkedItems61=gradeCatalogStage61(staged.items,base,nextTable,shared61);\n        const grainOwner61=items.find(o=>o.t==='pattern'&&Number.isFinite(o.grainPlane61));if(grainOwner61&&base.grainPlane61!==grainOwner61.grainPlane61)linkedItems61=grainApply61(linkedItems61,base,null,grainOwner61.grainPlane61,()=>staged.id++);\n        remember();items=linkedItems61;id=staged.id;");
 one("JSON.stringify({...base.grade58Table,nodeCount:basePts.length,refOwner27:base.id,refScope27:String(industrial127?.design156||workspaceIndex)})","JSON.stringify({...nextTable,baseColor:shared61.baseColor,nodeCount:basePts.length,refOwner27:base.id,refScope27:String(industrial127?.design156||workspaceIndex)})");
 one("targets=gradePriorNames28(base,normalizeTargets(cfg.targets,base));for(const t of targets)","targets=gradeAlign61(base,items,catalog61,cfg);for(const t of targets)");
 one("baseSize=cfg.base;steps=clone(cfg.steps67||{});","baseSize=catalog61.base;steps=clone(cfg.steps67||{});");
 one('delete restored.grade58Table;',"if(before&&typeof before.hadStroke61==='boolean'){if(before.hadStroke61)restored.strokeColor=before.stroke61;else delete restored.strokeColor;}if(before&&typeof before.hadIndustrialSize61==='boolean'&&restored.industrial127){restored.industrial127={...restored.industrial127};if(before.hadIndustrialSize61)restored.industrial127.size=before.industrialSize61;else delete restored.industrial127.size;}delete restored.grade58Table;delete restored.gradeCatalog61;");
 one("{hadSize:Object.prototype.hasOwnProperty.call(base,'size'),size:base.size}","{hadSize:Object.prototype.hasOwnProperty.call(base,'size'),size:base.size,hadStroke61:Object.hasOwn(base,'strokeColor'),stroke61:base.strokeColor,hadIndustrialSize61:Object.hasOwn(base.industrial127||{},'size'),industrialSize61:base.industrial127?.size}");
 // Keep colour selection and resetting consistent with the shared size.
 one("let picked=items.filter(o=>selected.has(o.id)&&strokeEligible(o)&&o.strokeColor!==c0);if(!picked.length){tell('Selecciona los elementos que deseas colorear.');return}remember();for(let o of picked)o.strokeColor=c0;update();","let picked=items.filter(o=>selected.has(o.id)&&strokeEligible(o));if(!picked.length){tell('Selecciona los elementos que deseas colorear.');return}const linked61=gradeRecolor61(items,picked,c0);if(linked61?.error){tell('Cada talla debe tener un color diferente.');return}remember();if(linked61)items=linked61.items;for(const o of picked)if(!linked61?.patterns.has(o.id))o.strokeColor=c0;update();");
 one("if(picked.length){remember();for(let o of picked)delete o.strokeColor;update()}tell('Color predeterminado restaurado.');","if(picked.length){const linked61=gradeRecolor61(items,picked,null,true);if(linked61?.error){tell('Cada talla debe tener un color diferente.');return}remember();if(linked61)items=linked61.items;for(const o of picked)if(!linked61?.patterns.has(o.id))delete o.strokeColor;update()}tell('Color predeterminado restaurado.');");
 // Grain tools: commit, orientation click, explicit numeric direction,
 // and completed endpoint drag. No work is added to pointermove.
 one("if(base.edgeGroups)piece.edgeGroups=cp(base.edgeGroups);if(Number.isFinite(base.grainAngle))piece.grainAngle=base.grainAngle;","if(base.edgeGroups)piece.edgeGroups=cp(base.edgeGroups);if(Number.isFinite(base.grainAngle))piece.grainAngle=base.grainAngle;if(Number.isFinite(base.grainPlane61))piece.grainPlane61=base.grainPlane61;");
 one("owner.grainAngle=angle;items.push(n);last=cp(n);","owner.grainAngle=angle;items.push(n);grainSync61(owner,n,angle);last=cp(items.find(o=>o.id===n.id)||n);");
 one("g.grainSpec={...g.grainSpec,angle,length:shape.length};selected=new Set([g.id]);","g.grainSpec={...g.grainSpec,angle,length:shape.length};grainSync61(target.owner,g,angle);selected=new Set([g.id]);");
 one("items.push(colorNew20(old))}selected=new Set([old.id]);update();return true}","items.push(colorNew20(old))}grainSync61(o,old,angle);selected=new Set([old.id]);update();return true}");
 one("w40RefreshDartMarks(a.before)}if(JSON.stringify(items)!==JSON.stringify(a.before))","w40RefreshDartMarks(a.before)}if(a.kind==='vertex'){const g=items.find(o=>o.id===a.id&&o.t==='grain'),prior=g&&a.before.find(o=>o.id===g.id);if(g&&prior&&g.p.some((p,i)=>dist(p,prior.p[i])>EPS)){const owner=items.find(o=>o.id===g.source&&o.t==='pattern');grainSync61(owner,g,Math.atan2(g.p[1].y-g.p[0].y,g.p[1].x-g.p[0].x)*180/Math.PI)}}if(JSON.stringify(items)!==JSON.stringify(a.before))");
 // Industrial data edit: only changed grain angles trigger a plane-wide update.
 one("rules140();shared.rules.validation140=conflicts140().map(x=>({...x}));remember();for(let o of pieces()){let d=drafts.get(o.id);if(!d)continue;o.industrial127=copy(d);","rules140();shared.rules.validation140=conflicts140().map(x=>({...x}));remember();let grainChange61=null;for(let o of pieces()){let d=drafts.get(o.id);if(!d)continue;if(d.grainAngle!==''&&d.grainAngle!=null&&Number.isFinite(+d.grainAngle)&&grainAngle61(+d.grainAngle)!==grainAngle61(o.industrial127?.grainAngle??o.grainAngle??90))grainChange61={owner:o,angle:+d.grainAngle};o.industrial127=copy(d);");
 one("p.grainAngle=+d.grainAngle;}}if(shared.order.plan137)","p.grainAngle=+d.grainAngle;}}if(grainChange61)grainSync61(grainChange61.owner,null,grainChange61.angle);if(shared.order.plan137)");
 // General edit-path optimisation: index only eligible roots and marks.
 one("function grain169Ensure(){if(!items.some(o=>o.t==='pattern'&&o.planLink41))return;let by=new Map(items.map(o=>[o.id,o])),marks=new Map();for(let g of items)if(g.t==='grain'&&by.get(g.source)?.t==='pattern'){if(!marks.has(g.source))marks.set(g.source,[]);marks.get(g.source).push(g)}for(let o of items.slice()){if(o.t!=='pattern'||!o.planLink41)continue;","function grain169Ensure(){const roots=items.filter(o=>o.t==='pattern'&&o.planLink41);if(!roots.length)return;const by=new Set(roots.map(o=>o.id)),marks=new Map();for(const g of items)if(g.t==='grain'&&by.has(g.source)){if(!marks.has(g.source))marks.set(g.source,[]);marks.get(g.source).push(g)}for(const o of roots){");
 one("let a=grain169Angle(Math.atan2(g.p[1].y-g.p[0].y,g.p[1].x-g.p[0].x)*180/Math.PI),L=dist(...g.p)","let a=(g.grainLinked61?grainAngle61:grain169Angle)(Math.atan2(g.p[1].y-g.p[0].y,g.p[1].x-g.p[0].x)*180/Math.PI),L=dist(...g.p)");
 // Calculate each candidate geometry only once, reusing the existing native
 // coordinate cache in the frequent containment checks across all tools.
 one("function w41Contained(o,p){let g=geo(o);","function w41Contained(o,p,g=perf118ReadGeo(o)){");
 one("const g=geo(o),b=bbox(g.p);if(b.x<box.x-1e-6","const g=perf118ReadGeo(o),b=bbox(g.p);if(b.x<box.x-1e-6");
 one("if(!w41Contained(o,base.p)||construction&&g.p.some","if(!w41Contained(o,base.p,g)||construction&&g.p.some");
 one("v.id!==base.id&&w41Contained(o,v.p)","v.id!==base.id&&w41Contained(o,v.p,g)");
 return html;
}
