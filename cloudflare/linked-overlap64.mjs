// Each extracted contour owns intervals of paths, not necessarily whole objects.
// Resolve a junction using only its two original paths. A former endpoint
// may now lie in the middle of a longer hem.
function linkedJunction67(a,b,r,s){
  const x=w41Slice(a.p,r.end,r.end)[0],y=w41Slice(b.p,s.start,s.start)[0];
  if(dist(x,y)<1e-7)return;
  const onA=w41Param(a.p,y),onB=w41Param(b.p,x);
  if(onA.d<1e-6&&onB.d>=1e-6)a.end=onA.t;
  else if(onB.d<1e-6&&onA.d>=1e-6)b.start=onB.t;
}

function linkedRetie64(refs) {
  const sources = new Map(items.map(o => [o.id,o]));
  const paths = refs.map(r => {
    const o = sources.get(r.id), p = o && wPaths(o)[r.i]?.p;
    if (p) return {p, sig:w41Sig(o), start:r.start, end:r.end};
  });
  const partial = t => t > 1e-8 && t < 1-1e-8;
  const cross = (a,b) => a.x*b.y-a.y*b.x;
  for (let i=0;i<refs.length;i++) {
    const j=(i+1)%refs.length, r=refs[i], s=refs[j], a=paths[i], b=paths[j];
    if (!a || !b || (a.sig===r.sig && b.sig===s.sig)) continue;
    const old=r.p.at(-1);
    if (dist(old,s.p[0])>1e-5) continue;
    const left=partial(r.end), right=partial(s.start);
    if (!left && !right){if(r.id!==s.id)linkedJunction67(a,b,r,s);continue;}
    if (r.id===s.id && r.i===s.i) {
      // A split introduced by another pattern need not move with the far end.
      if (left && right && Math.abs(r.end-s.start)<1e-8 && a.p.length===2) {
        const q=w41Param(a.p,old);
        if (q.d<1e-6 && partial(q.t)) a.end=b.start=q.t;
      }
      continue;
    }
    const x=w41Slice(a.p,r.end,r.end)[0], y=w41Slice(b.p,s.start,s.start)[0];
    if (dist(x,y)<1e-7) continue;
    if (!left || !right) {
      const q=left?w41Param(a.p,y):w41Param(b.p,x);
      if (q.d<1e-6) {
        if (left) a.end=q.t;
        else b.start=q.t;
        continue;
      }
    }
    // Only intersect the two original neighbours, never a nearby sibling.
    let best=Infinity, hit;
    for (let k=1;k<a.p.length;k++) for (let l=1;l<b.p.length;l++) {
      const u=sub(a.p[k],a.p[k-1]),v=sub(b.p[l],b.p[l-1]),d=cross(u,v);
      if (Math.abs(d)<1e-10) continue;
      const w=sub(b.p[l-1],a.p[k-1]), t=cross(w,v)/d, z=cross(w,u)/d;
      if (Math.min(t,z)<-1e-9 || Math.max(t,z)>1+1e-9) continue;
      const q=cadAt(a.p[k-1],a.p[k],t), score=dist(q,x)+dist(q,y);
      if (score<best) {best=score;hit=q}
    }
    if (hit) {a.end=w41Param(a.p,hit).t;b.start=w41Param(b.p,hit).t}
  }
  paths.forEach((a,i)=>{
    const r=refs[i];
    if (!a || (r.start===a.start && r.end===a.end)) return;
    if ((r.end-r.start)*(a.end-a.start)<=0) throw Error('El cambio invierte o elimina un tramo del molde.');
    r.start=a.start;r.end=a.end;r.p=w41Slice(a.p,r.start,r.end);r.sig=a.sig;
  });
}

// Ignore open extensions when following the outside face of a single family.
function linkedTrim64(adj,arcs,seen) {
  const queue=[];
  for (const [v,list] of adj) if(list.length===1) queue.push(v);
  while(queue.length) {
    const list=adj.get(queue.pop());
    if(list.length!==1) continue;
    const i=list.pop(), {rev,b}=arcs[i], other=adj.get(b);
    seen.add(i);seen.add(rev);
    other.splice(other.indexOf(rev),1);
    if(other.length===1) queue.push(b);
  }
}

// V3 traverses planar faces. A crossing must be a vertex and a coincident
// interval must appear exactly once, even when the paths run in reverse.
function linkedEdges69(parts) {
  const unique=new Set(),out=[];
  const point=q=>Math.round(q.x*1e6)+','+Math.round(q.y*1e6);
  for(const e of xJunctionParts(parts)){
    const path=e.p.map(point);
    const key=path.join(';'),inverse=path.reverse().join(';');
    if(unique.has(key)||unique.has(inverse))continue;
    unique.add(key);
    out.push(e);
  }
  return out;
}

function linkedContours64(draft,roots,baseIds) {
  const all=linkedCandidatesBuild198(draft,true);
  if (!roots.length) return all;
  const seen=new Set(all.map(c=>c.key));
  for (const root of roots) {
    const own=new Set(linkedRefs196(root).map(r=>r.id));
    const subset=draft.filter(o=>own.has(o.id)).concat(draft.filter(o=>!baseIds.has(o.id)&&!own.has(o.id)));
    if (subset.length===draft.length) continue;
    for (const c of linkedCandidatesBuild198(subset,true)) {
      if (!seen.has(c.key)) {seen.add(c.key);all.push(c)}
    }
  }
  return all;
}

export function patchLinkedOverlap64(html) {
  const replace=(from,to)=>{
    if (html.split(from).length!==2) throw Error('linked-overlap64: '+from);
    html=html.replace(from,()=>to);
  };
  // Keep cardinal snapping for a nearly horizontal or vertical stroke.
  // A long slanted leg must not be straightened solely by its angle.
  replace('if(bestDiff>8)return b;let L=Math.hypot(dx,dy)', 'if(bestDiff>8||(linkedDraft197&&tool==="line"&&Math.min(Math.abs(dx),Math.abs(dy))*z>3))return b;let L=Math.hypot(dx,dy)');
  replace('function linkedBaseGroups197(os)',linkedRetie64+'\n'+linkedJunction67+'\n'+linkedTrim64+'\n'+linkedEdges69+'\n'+linkedContours64+'\nfunction linkedBaseGroups197(os)');
  replace('refs=w41Replacement96(refs);let parts=refs.map(r=>','refs=w41Replacement96(refs);if(linkedLocal196&&linkedBaseline197)linkedRetie64(refs);let parts=refs.map(r=>');
  replace('if(!w41Contained(x,sourceP))','if(linkedLocal196&&linkedBaseline197?.baseIds.has(x.id)&&!old)continue;if(!w41Contained(x,sourceP))');
  replace('linkedCandidates198=linkedCandidatesBuild198(draft);','linkedCandidates198=linkedContours64(draft,roots,ctx.ids);');
  replace('function base115Cycles(os){','function base115Cycles(os,trim64=false){');
  replace('parts=xParts();}finally{items=all;}', 'parts=xParts();if(trim64)parts=linkedEdges69(parts);}finally{items=all;}');
  replace('const angle=i=>{let p=arcs[i].p','if(trim64)linkedTrim64(adj,arcs,seen);const angle=i=>{let p=arcs[i].p');
  replace('function linkedCandidatesBuild198(draft){','function linkedCandidatesBuild198(draft,trim64=false){');
  replace('for(let c of base115Cycles(os)){','for(let c of base115Cycles(os,trim64)){');
  replace("if(!staged.changed.length)error=", "if(!staged.changed.length)error=linkedCandidates198.length&&draft.some(o=>!ctx.ids.has(o.id))?'Si dibujaste otro borde, elige «Usar contorno» en la pieza correspondiente y revisa la vista previa.':");
  // Only manual selection may borrow an existing edge from a different family.
  replace('let ids=new Set(link.refs.map(r=>r.id)),rank=candidates.map',`let ids=new Set(link.refs.map(r=>r.id));
  if(linkedBaseline197){
    candidates=candidates.filter(c=>[...c.ids].every(k=>ids.has(k)||!linkedBaseline197.baseIds.has(k)));
    if(!candidates.length)throw Error('El borde queda abierto o pertenece a otro molde. Revisa la unión o elige el contorno de la pieza.');
  }
  let rank=candidates.map`);
  return html;
}
