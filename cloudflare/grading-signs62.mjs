// Keep size progression separate from Cartesian direction. Stored DX/DY
// continue to be real signed world coordinates, so no existing geometry,
// exports, linked patterns or saved rules require migration.
const signHelpers62=String.raw`
function gradeSizeSigned62(world,side,U=1){
 if(!Number.isFinite(world))return NaN;
 return world===0||!side?0:Math.abs(world/U)*Math.sign(side)
}
function gradeSizeCell62(world,side,U=1,dec=8){const v=gradeSizeSigned62(world,side,U);return Number.isFinite(v)?String(+v.toFixed(dec)):''}
function gradeSizeStep62(value,side,direction){
 if(!Number.isFinite(value)||!side)return 0;
 return Math.abs(value)/Math.max(1,Math.abs(side))*(direction<0?-1:1)
}
function gradeWorldSize62(value,side,direction,U=1){return Math.abs(value)*Math.sign(side)*(direction<0?-1:1)*U}
function gradeDirection62(explicit,step,targets,point,axis,fallback=1){
 if(explicit===1||explicit===-1)return explicit;
 if(Number.isFinite(step)&&step!==0)return Math.sign(step);
 const field=typeof point==='string'?'internal27':'rules';
 for(const t of targets){const v=t[field]?.[point]?.[axis];if(Number.isFinite(v)&&v!==0&&t.side)return Math.sign(v)*Math.sign(t.side)}
 return fallback<0?-1:1
}
function gradeOutward62(p,i,axis,winding,bounds){
 if(!Number.isInteger(i)||!p[i]||p.length<3)return 1;
 const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length];
 const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-b.x,vy=c.y-b.y,L1=Math.hypot(ux,uy)||1,L2=Math.hypot(vx,vy)||1;
 const n=axis==='x'?winding*(uy/L1+vy/L2):-winding*(ux/L1+vx/L2);
 if(Math.abs(n)>1e-6)return Math.sign(n);
 const middle=axis==='x'?(bounds.x+bounds.X)/2:(bounds.y+bounds.Y)/2;
 return b[axis]<middle?-1:1
}
`;
export function patchGradingSigns62(html){
 const one=(old,next)=>{if(html.split(old).length!==2)throw Error('grading signs anchor: '+old.slice(0,130));html=html.replace(old,next)};
 one('function gradeSequential27(value,side,dir=0,existing=0){',signHelpers62+'\nfunction gradeSequential27(value,side,dir=0,existing=0){');
 // Remove the visible lock card, not the saved axes or advanced axis controls.
 const start=html.indexOf("    const locks=document.createElement('div');\n    locks.className='cadLocks';");
 const end=html.indexOf("    const actions=pick('.g63-actions');",start);
 if(start<0||end<=start)throw Error('grading lock card anchor');
 html=html.slice(0,start)+"    function syncCAD(){pick('.axisCross b').textContent=internalPoint27()?'•':gradeNodes.indexOf(point)+1;}\n"+html.slice(end);
 one("side.append(locks,pick('#g63Status'),actions);","side.append(pick('#g63Status'),actions);");
 // Direction preference: explicit arrow, stored step, existing rule, then
 // outward direction of an untouched contour. An internal point defaults +.
 one("function stepFromSequentialEntry(val,side,axis){return gradeSequential27(val,side,directions27[point]?.[axis],stepStore27(point)[point]?.[axis])}",
 "const bounds62=bbox(basePts),winding62=Math.sign(sgnArea(basePts))||1;\n    function directionFor62(axis){return gradeDirection62(directions27[point]?.[axis],stepStore27(point)[point]?.[axis],targets,point,axis,gradeOutward62(basePts,point,axis,winding62,bounds62))}\n    function stepFromSequentialEntry(val,side,axis){return gradeSequential27(val,side,directions27[point]?.[axis],stepStore27(point)[point]?.[axis])}");
 one("active=Number(sign)===(d[a]||Math.sign(p[a])||0);","active=Number(sign)===directionFor62(a);");
 // Explain the distinction without taking room away from the table.
 one("    function rebuildTable(){\n      el.headRow.replaceChildren();\n      const heads = mode==='cartesian' ? ['', 'Talla', 'DX ('+unit+')', 'DY ('+unit+')']",
 "    let gradeInputs62=[];\n    const sizeHint62=({es:'Tallas menores: negativo. Tallas mayores: positivo. Las flechas indican la dirección real.',en:'Smaller sizes: negative. Larger sizes: positive. The arrows set the actual direction.',fr:'Tailles inférieures : négatif. Tailles supérieures : positif. Les flèches indiquent la direction réelle.',pt:'Tamanhos menores: negativo. Tamanhos maiores: positivo. As setas definem a direção real.',de:'Kleinere Größen: negativ. Größere Größen: positiv. Die Pfeile geben die tatsächliche Richtung an.',it:'Taglie inferiori: negativo. Taglie superiori: positivo. Le frecce indicano la direzione effettiva.'})[langCAD]||'Tallas menores: negativo. Tallas mayores: positivo. Las flechas indican la dirección real.';\n    function rebuildTable(){\n      gradeInputs62=[];el.headRow.replaceChildren();\n      const heads = mode==='cartesian' ? ['', 'Talla', 'DX ('+unit+')', 'DY ('+unit+')']");
 one("heads.forEach((h,i)=>{ const th=document.createElement('th'); th.textContent=h; if(i===0) th.className='colorCol'; el.headRow.append(th); });","heads.forEach((h,i)=>{ const th=document.createElement('th'); th.textContent=h; if(i===0) th.className='colorCol'; if(i>=2&&mode==='cartesian')th.title=sizeHint62; el.headRow.append(th); });");
 one("const val1=mode==='cartesian' ? (Number.isFinite(rule.x)?rule.x/U:NaN) : polar.dist;\n        const val2=mode==='cartesian' ? (Number.isFinite(rule.y)?rule.y/U:NaN) : polar.ang;",
 "const val1=mode==='cartesian' ? gradeSizeSigned62(rule.x,entry.side,U) : polar.dist;\n        const val2=mode==='cartesian' ? gradeSizeSigned62(rule.y,entry.side,U) : polar.ang;");
 one("const [i1,i2]=tr.querySelectorAll('input');if(internalPoint27()){i1.placeholder='Auto';i2.placeholder='Auto';i1.title=i2.title='Vacío: movimiento automático con el patrón. 0 fija ese eje respecto a la base.';}",
 "const [i1,i2]=tr.querySelectorAll('input');gradeInputs62.push({entry,x:i1,y:i2});if(mode==='cartesian')i1.title=i2.title=sizeHint62;if(internalPoint27()){i1.placeholder='Auto';i2.placeholder='Auto';i1.title=i2.title='Vacío: movimiento automático con el patrón. 0 fija ese eje respecto a la base.';}");
 one("if(internalPoint27()&&input.value===''){automaticAxis27(point,a);for(const row of el.bodyRows.querySelectorAll('tr[data-size67]'))row.querySelectorAll('input')[a==='x'?0:1].value='';",
 "if(input.validity.badInput)return;\n          if(internalPoint27()&&input.value===''){automaticAxis27(point,a);for(const row of gradeInputs62)row[a].value='';");
 one("if(sequential){const value=stepFromSequentialEntry(input.valueAsNumber,entry.side,a)*U;distributeAxis27(point,a,value);for(const row of el.bodyRows.querySelectorAll('tr[data-size67]')){if(row===tr)continue;const rule=getRule(targets[+row.dataset.size67],point),inp=row.querySelectorAll('input')[a==='x'?0:1];inp.value=Number.isFinite(rule[a])?+(rule[a]/U).toFixed(8):'';}panel.querySelector(a==='x'?'#step67x':'#step67y').value=value/U;}\n            else {let r=getRule(entry,point);r[a]=input.valueAsNumber*U;setRuleAxis(entry,point,r)}",
 "const direction=directionFor62(a);if(!directions27[point])directions27[point]={};directions27[point][a]=direction;\n            if(sequential){const value=gradeSizeStep62(input.valueAsNumber,entry.side,direction)*U;distributeAxis27(point,a,value);for(const row of gradeInputs62){if(row.entry===entry)continue;const field=typeof point==='string'?'internal27':'rules',v=row.entry[field]?.[point]?.[a],inp=row[a],text=gradeSizeCell62(v,row.entry.side,U);if(inp.value!==text)inp.value=text;}panel.querySelector(a==='x'?'#step67x':'#step67y').value=value/U;}\n            else {let r=getRule(entry,point);r[a]=gradeWorldSize62(input.valueAsNumber,entry.side,direction,U);setRuleAxis(entry,point,r)}");
 one("i1.onblur=()=>{const v=getRule(entry,point).x;if(mode==='cartesian')i1.value=Number.isFinite(v)?+(v/U).toFixed(8):''};i2.onblur=()=>{const v=getRule(entry,point).y;if(mode==='cartesian')i2.value=Number.isFinite(v)?+(v/U).toFixed(8):''};",
 "i1.onblur=()=>{const v=getRule(entry,point).x;if(mode==='cartesian')i1.value=gradeSizeCell62(v,entry.side,U)};i2.onblur=()=>{const v=getRule(entry,point).y;if(mode==='cartesian')i2.value=gradeSizeCell62(v,entry.side,U)};");
 // Global UI optimization: stable object order allows the side list to
 // update only labels/selection classes instead of traversing/rebuilding
 // the DOM again for every tool selection or point edit.
 one("if(r.o!==o||r.label!==(o.name||o.t+' '+o.id)||r.active!==selected.has(o.id))break;\n   start++",
 "if(r.o!==o)break;\n   const label=o.name||o.t+' '+o.id,active=selected.has(o.id);\n   if(r.label!==label){r.el.textContent='◇  '+label;r.label=label}\n   if(r.active!==active){r.el.classList.toggle('active',active);r.active=active}\n   start++");
 return html;
}
