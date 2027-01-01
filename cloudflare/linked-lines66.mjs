// Clip finite straight strokes to the inside of a pattern. Test every interval
// separately so an indentation never acquires a bridge across empty space.
function linkedIntervals66([a,b],ring){
  const u=sub(b,a), len=dist(a,b);
  if(len<1e-6)return [];
  const ts=[0,1],out=[];
  for(let i=0;i<ring.length;i++){
    const p=ring[i],v=sub(ring[(i+1)%ring.length],p),w=sub(p,a),d=cr(u,v);
    if(Math.abs(d)<1e-10){
      if(Math.abs(cr(w,u))<1e-7*len)ts.push(dot(w,u)/(len*len));
      continue;
    }
    const s=cr(w,u)/d;
    if(s>=-1e-8&&s<=1+1e-8)ts.push(cr(w,v)/d);
  }
  const sorted=ts.filter(t=>t>=0&&t<=1).sort((x,y)=>x-y);
  for(let i=1;i<sorted.length;i++){
    const l=sorted[i-1],h=sorted[i],mid=cadAt(a,b,(l+h)/2);
    if((h-l)*len<1e-6||!w40Inside(mid,ring))continue;
    if(ring.some((p,k)=>dist(mid,projection(mid,p,ring[(k+1)%ring.length]))<1e-6))continue;
    const left=cadAt(a,b,l),right=cadAt(a,b,h);
    if(out.length&&dist(out.at(-1)[1],left)<1e-6)out.at(-1)[1]=right;
    else out.push([left,right]);
  }
  return out;
}

function linkedLines66(roots,before){
  const ctx=linkedBaseline197;
  if(!ctx||!linkedLocal196)return;
  const originals=new Map(ctx.originals.map(o=>[o.id,o]));
  const priorByLine=new Map();
  for(const m of before.values())if(m.editOrigin41!=null){
    const k=m.source+':'+m.editOrigin41;
    if(!priorByLine.has(k))priorByLine.set(k,[]);
    priorByLine.get(k).push(m);
  }
  const lines=items.filter(o=>ctx.draftIds.has(o.id)&&o.t==='line'&&o.p.length===2);
  const boundary=new Set(items.filter(o=>o.t==="pattern"&&o.grade58Source==null).flatMap(o=>linkedRefs196(o).map(r=>r.id)));
  for(const key of roots){
    const piece=items.find(o=>o.id===key),link=piece.planLink41;
    if(!link||piece.planFold108)continue;
    const oldLink=before.get(key)?.planLink41;
    const reshaped=JSON.stringify(oldLink?.base)!==JSON.stringify(link.base);
    let F;
    for(const line of lines){
      const prior=priorByLine.get(key+':'+line.id)||[];
      if(ctx.baseIds.has(line.id)&&!prior.length&&!line.linkedExtra65?.includes(key))continue;
      const orig=originals.get(line.id);
      if(orig&&w41Sig(orig)===w41Sig(line)&&!(reshaped&&prior.some(m=>m.clipped66)))continue;
      const current=items.filter(m=>m.source===key&&m.editOrigin41===line.id);
      const parts=boundary.has(line.id)?[]:linkedIntervals66(line.p,link.base);
      if(!parts.length&&!current.length)continue;
      F??=w41Transform(link.base,piece.p);
      items=items.filter(m=>m.source!==key||m.editOrigin41!==line.id);
      parts.forEach((p,i)=>{
        const old=prior[i]||current[i];
        const mark={...cp(line),id:old?.id??id++,source:key,editOrigin41:line.id,
          internal80:true,clipped66:true,p:p.map(F.map)};
        delete mark.linkedExtra65;delete mark.link156;delete mark.identityOwner161;
        if(old?.link156)mark.link156=old.link156;
        items.push(mark);
      });
    }
  }
}

function linkedDiff66(originals,ids,draft){
  const old=new Map(originals.filter(o=>ids.has(o.id)&&o.t==='line').map(o=>[o.id,o]));
  const added=[],removed=[],modified=[];
  for(const o of draft)if(o.t==='line'){
    const last=old.get(o.id);
    if(!last)added.push(o);
    else if(w41Sig(o)!==w41Sig(last))modified.push(o);
    old.delete(o.id);
  }
  removed.push(...old.values());
  return {added,removed,modified};
}

export function patchLinkedLines66(html){
  function replace(from,to){
    if(html.split(from).length!==2)throw Error('linked-lines66: '+from);
    html=html.replace(from,()=>to);
  }
  replace('function linkedMarks65(',[linkedIntervals66,linkedLines66,linkedDiff66,'function linkedMarks65('].join('\n'));
  replace('const graded156=new Set(), internal65=', 'if(!warnings.length&&typeof linkedBaseline197!=="undefined"&&linkedBaseline197)linkedLines66(roots,before);const graded156=new Set(), internal65=');
  replace("linkedSvg197(side,linkedTrace197(originals,ctx.ids),linkedTrace197(draft,draftIds),{height:190});el('small',side,'Discontinuo: anterior · Azul: edición actual');",`
  const diff66=linkedDiff66(originals,ctx.ids,draft);
  const colors66=new Map([...diff66.added.map(o=>[o.id,'#58efad']),...diff66.modified.map(o=>[o.id,'#ffd26e'])]);
  const removed66=new Set(diff66.removed.map(o=>o.id));
  const trace66=(os,ids,old)=>os.filter(o=>ids.has(o.id)&&!o.autoCrossV38).map(o=>{
    const g=geo(o);return {p:g.p,closed:g.closed,color:old?(removed66.has(o.id)?'#ff8383':null):colors66.get(o.id)};
  });
  linkedSvg197(side,trace66(originals,ctx.ids,true),trace66(draft,draftIds,false),{height:190});
  el('small',side,'Discontinuo · anterior');
  const summary66=el('div',side);summary66.style.cssText='display:flex;gap:12px;flex-wrap:wrap;margin:6px 0';
  for(const [list,color,name] of [[diff66.added,'#58efad','Agregadas'],[diff66.removed,'#ff8383','Eliminadas'],[diff66.modified,'#ffd26e','Modificadas']]){
    el('span',summary66,name+' · '+list.length).style.color=color;
  }`);
  replace("prior?'#94a9bc':v.color||'#bce5ff'","prior?v.color||'#94a9bc':v.color||'#bce5ff'");
  replace("if(error){status.textContent='No se puede aplicar: '+error;",`if(error){
    const affected=roots.filter(o=>ctx.chosen.has(o.id)&&linkedRefs196(o).some(r=>removed66.has(r.id)));
    if(affected.length&&/contorno cerrado|borde queda abierto|tramo de reemplazo/.test(error)){
      error='Revisa el borde eliminado en '+affected.map(linkedLabel197).join(', ')+'. Vuelve a editar y une los extremos del tramo rojo o elige un contorno cerrado válido.';
    }
    status.textContent='No se puede aplicar: '+error;`);
  return html;
}
