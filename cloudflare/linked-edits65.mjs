// Compute additions, removals and edits independently of the polygon vertices.
function linkedMarks65(before,after) {
  const changed=new Set(), old=new Map();
  for(const o of before) if(o.source!=null) old.set(o.id,o);
  for(const o of after) if(o.source!=null) {
    const prev=old.get(o.id);
    if(!prev||prev.source!==o.source||w41Sig(prev)!==w41Sig(o)){
      changed.add(o.source);
      if(prev)changed.add(prev.source);
    }
    old.delete(o.id);
  }
  for(const o of old.values())changed.add(o.source);
  return changed;
}

// Propose an expansion only when the added edges form one unique enclosing
// contour with the original pattern. Never infer a cut from an internal line.
function linkedExpansion65(root,draft,baseIds,candidates) {
  const link=root.planLink41;
  if(!link||root.planFold108)return null;
  const own=new Set(link.refs.map(r=>r.id)), byId=new Map(draft.map(v=>[v.id,v]));
  if(link.refs.some(r=>!byId.has(r.id)||w41Sig(byId.get(r.id))!==r.sig))return null;
  const outside=draft.filter(o=>!baseIds.has(o.id)&&['line','poly','curve','arc'].includes(o.t)&&geo(o).p.some(p=>!w40Inside(p,link.base)));
  if(!outside.length)return null;
  const area=Math.abs(sgnArea(link.base)), hits=[];
  candidates.forEach((c,i)=>{
    if(!outside.every(o=>c.ids.has(o.id))||![...c.ids].some(k=>own.has(k)))return;
    if([...c.ids].some(k=>baseIds.has(k)&&!own.has(k)))return;
    if(Math.abs(sgnArea(c.p))<=area+1e-6)return;
    if(link.base.every((p,j)=>w40Inside(p,c.p)&&w40Inside(cadAt(p,link.base[(j+1)%link.base.length],.5),c.p)))hits.push(i);
  });
  return hits.length===1?hits[0]:null;
}

export function patchLinkedEdits65(html) {
  const replace=(from,to)=>{
    if(html.split(from).length!==2)throw Error('linked-edits65: '+from);
    html=html.replace(from,()=>to);
  };
  replace('function linkedStage196(source,ids){',linkedMarks65+'\n'+linkedExpansion65+'\nfunction linkedStage196(source,ids){');
  replace('const graded156=new Set();','const graded156=new Set(), internal65=linkedLocal196&&linkedBaseline197?linkedMarks65(before.values(),items):new Set();');
  replace('if(!old||JSON.stringify(base.p)===JSON.stringify(old.p))continue;', 'if(!old||(!internal65.has(base.id)&&JSON.stringify(base.p)===JSON.stringify(old.p)))continue;');
  replace('return {items:cp(items),id,changed:changed.map(o=>o.id),scope:[...scope]};',`
 const ids65=new Set(changed.map(o=>o.id));
 for(const k of linkedMarks65(source,items))if(scope.has(k))ids65.add(k);
 return {items:cp(items),id,changed:[...ids65],scope:[...scope]};`);
  replace("else if(['grain','notch','aux'].includes(m.t)||m.button81)out.push({p:m.p,color:'#e4f2fb'})",`else if(m.p?.length){
    const g=geo(m);out.push({p:g.p,closed:g.closed,color:'#e4f2fb'})
  }`);
  replace('picture(o,a,[]),picture(q,b,','picture(o,a,originals.filter(v=>v.source===o.id&&v.t!==\'seam\')),picture(q,b,');
  replace('let result=null;for(const r of roots){let l=',`
  const options65=roots.map(r=>linkedExpansion65(r,draft,ctx.ids,linkedCandidates198));
  roots.forEach((r,i)=>{
    const pick=options65[i];
    if(pick!=null&&options65.indexOf(pick)===options65.lastIndexOf(pick)&&!linkedChoices198.has(r.id))linkedChoices198.set(r.id,pick);
  });
  let result=null;for(const r of roots){let l=`);
  replace('let draft=originals.filter(o=>ids.has(o.id)&&!o.autoCrossV38);',`
  for(const o of originals)if(!o.source&&o.linkedExtra65?.some(k=>group.roots.includes(k)))ids.add(o.id);
  let draft=originals.filter(o=>ids.has(o.id)&&!o.autoCrossV38);`);
  replace('staged=linkedStage196(source,ctx.chosen);if(!staged.changed.length)error=',`
  staged=linkedStage196(source,ctx.chosen);
  const old65=new Map(originals.filter(o=>ctx.ids.has(o.id)).map(o=>[o.id,w41Sig(o)]));
  const touched65=draft.length!==old65.size||draft.some(o=>w41Sig(o)!==old65.get(o.id));
  for(const o of staged.items)if(draftIds.has(o.id)&&!ctx.ids.has(o.id)&&!staged.items.some(m=>m.editOrigin41===o.id||m.t==='pattern'&&linkedRefs196(m).some(r=>r.id===o.id)))o.linkedExtra65=[...ctx.chosen];
  if(!staged.changed.length&&!touched65)error=`);
  replace("status.textContent=staged.changed.length+' patrones y tallas", "status.textContent=!staged.changed.length?'Solo cambia el plano base. Para sustituir un borde, elige Usar contorno en la pieza antes de confirmar.':staged.changed.length+' patrones y tallas");
  replace("tell(result?'Plano y '+result.changed.length", "tell(result&&!result.changed.length?'Plano base actualizado. Los moldes conservaron sus contornos.':result?'Plano y '+result.changed.length");
  replace('linkedBaseline197?.baseIds.has(x.id)&&!old','linkedBaseline197?.baseIds.has(x.id)&&!old&&!x.linkedExtra65?.includes(o.id)');
  replace('if(!existing&&linkedBaseline197.baseIds.has(x.id))continue;', 'if(!existing&&linkedBaseline197.baseIds.has(x.id)&&!x.linkedExtra65?.includes(o.id))continue;');
  replace('if(!linkedDraft197)return;resize();cadFit(items);',`if(!linkedDraft197)return;resize();cadFit(items);
    if(!dim.hidden){
      const r=dim.getBoundingClientRect(), canvas=c.getBoundingClientRect();
      if(r.right>canvas.left+canvas.width*.25 && r.left<canvas.left+canvas.width*.75){
        linkedDraft197.dim65=[dim.style.left,dim.style.top];
        dimPlace(innerWidth-r.width-8,canvas.top+10);
      }
    }`);
  replace('workspaceApply(state);linkedDraft197=null;', 'workspaceApply(state);if(ctx.dim65)[dim.style.left,dim.style.top]=ctx.dim65;linkedDraft197=null;');
  replace('if(o.editOrigin41!==undefined)o.editOrigin41=remap.get(o.editOrigin41)??null', 'if(o.linkedExtra65)o.linkedExtra65=o.linkedExtra65.map(k=>remap.get(k)).filter(k=>k!=null);if(o.editOrigin41!==undefined)o.editOrigin41=remap.get(o.editOrigin41)??null');
  return html;
}
