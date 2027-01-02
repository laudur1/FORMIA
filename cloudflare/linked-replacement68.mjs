// Trace the missing runs from their original anchors, before searching the
// faces of the entire drawing. Only new straight segments can be snapped.
function linkedReplacement68(piece,scene,ctx){
  const link=piece.planLink41;
  if(!link||piece.planFold108)return;
  const sources=new Map(scene.map(o=>[o.id,o])),refs=cp(link.refs);
  const exists=r=>sources.has(r.id);
  if(refs.every(exists)||!refs.some(exists))return;
  if(refs.some(r=>exists(r)&&w41Sig(sources.get(r.id))!==r.sig))return;
  const pool=scene.filter(o=>ctx.draftIds.has(o.id)&&!ctx.baseIds.has(o.id)&&!o.source&&o.t==='line'&&o.p.length===2);
  if(!pool.length)return;
  const tol=.1, used=new Set(), pending=new Map(),es=[];
  let maxGap=0, budget=50000;
  // The hem may continue past the original corner. Follow only the portion
  // up to that corner; keep the remainder and its source ID in the drawing.
  function trimAt(line,anchor){
    const [a,b]=line.p,u=sub(b,a),l=dot(u,u);
    if(!l)return null;
    const t=dot(sub(anchor,a),u)/l;
    if(t<=1e-7||t>=1-1e-7)return null;
    const q=cadAt(a,b,t);
    return dist(anchor,q)<=tol+1e-8?anchor:null;
  }
  function route(start,end){
    if(dist(start,end)<=2*tol)return;
    const paths=[];
    function walk(at,path){
      if(paths.length>1||budget<=0)return;
      if(path.length&&dist(at,end)<=tol+1e-8){paths.push(path);return}
      if(path.length>=64){budget=0;return}
      for(const o of pool){
        if(--budget<=0||paths.length>1)return;
        if(used.has(o.id))continue;
        const entry=path.length?null:trimAt(o,start),exit=trimAt(o,end);
        for(const first of [0,1]){
          if(!entry&&dist(at,o.p[first])>tol+1e-8)continue;
          const from=entry||o.p[first],to=exit||o.p[1-first];
          if(dot(sub(to,from),sub(o.p[1-first],o.p[first]))<=0)continue;
          used.add(o.id);
          walk(to,path.concat({o,first,entry,exit}));
          used.delete(o.id);
        }
      }
    }
    walk(start,[]);
    if(paths.length>1)budget=0;
    if(paths.length!==1||budget<=0)return;
    return paths[0];
  }
  // At a shared hem a family can end partway along a longer source line.
  // Extend just its interval to the nearest new endpoint on the same rail.
  // A parallel from another family is never a candidate for this operation.
  function extend(ref,atEnd,anchor){
    const o=sources.get(ref.id),k=atEnd?ref.p.length-1:0;
    if(o?.t!=='line'||o.p.length!==2||dist(ref.p[k],anchor)>1e-6)return;
    const v=sub(anchor,ref.p[atEnd?k-1:1]),u=sub(o.p[1],o.p[0]),len=dot(u,u);
    if(!len)return;
    let best=Infinity,hit;
    for(const line of pool)for(const q of line.p){
      if(--budget<=0)return;
      const d=dist(anchor,q);
      if(d<=tol||d>=best||dot(sub(q,anchor),v)<=0)continue;
      const t=dot(sub(q,o.p[0]),u)/len;
      if(t<0||t>1||dist(q,cadAt(o.p[0],o.p[1],t))>1e-6)continue;
      best=d;hit=q;
    }
    return hit;
  }
  const wrapped=!exists(refs[0])&&!exists(refs.at(-1));
  if(wrapped)while(!exists(refs[0]))refs.push(refs.shift());
  for(let i=0;i<refs.length;){
    const index=i,r=refs[i++];
    if(exists(r)){es.push({o:sources.get(r.id),p:r.p});continue}
    while(i<refs.length&&!exists(refs[i]))i++;
    let start=r.p[0],end=refs[i-1].p.at(-1),path=route(start,end);
    if(!path&&budget>0){
      const prev=refs[(index+refs.length-1)%refs.length],next=refs[i%refs.length];
      const a=extend(prev,true,start),b=extend(next,false,end);
      if(!a&&!b)return;
      path=route(a||start,b||end);
      if(!path)return;
      if(a)prev.p[prev.p.length-1]=start=cp(a);
      if(b)next.p[0]=end=cp(b);
    }
    if(!path)return;
    let a=start;
    for(let j=0;j<path.length;j++){
      const {o,first,entry,exit}=path[j],n=path[j+1],tip=exit||o.p[1-first];
      const b=n?cadAt(tip,n.o.p[n.first],.5):end;
      const gap=n?dist(tip,n.o.p[n.first]):dist(tip,end);
      maxGap=Math.max(maxGap,gap,dist(a,entry||o.p[first]));
      if(dist(a,b)<1e-5||dot(sub(b,a),sub(tip,o.p[first]))<=0)return;
      const p=cp([a,b]),points=cp(o.p);
      if(!entry)points[first]=cp(a);
      if(!exit)points[1-first]=cp(b);
      // If the joint is inside a longer line, keep the extra span and
      // project that endpoint onto the repaired direction. Reject large edits.
      const u=sub(b,a),len2=dot(u,u);
      for(const k of [0,1]){
        const clipped=k===first?entry:exit;
        if(!clipped)continue;
        const t=dot(sub(points[k],a),u)/len2;
        if(k===first?t>1e-7:t<1-1e-7)return;
        const q=cadAt(a,b,t),delta=dist(q,points[k]);
        if(delta>tol+1e-8)return;
        maxGap=Math.max(maxGap,delta);
        if(delta>1e-8)points[k]=q;
      }
      const line={...o,p:points};
      pending.set(o,line.p);used.add(o.id);es.push({o:line,p});a=b;
    }
  }
  // A closure saved at extraction has no drawing ID. Recover only those
  // directed edges present in the saved perimeter, never bridge a new gap.
  const closed=link.autoClosure11||link.gapsMM;
  const ring=[];
  for(let i=0;i<es.length;i++){
    const e=es[i],a=e.p.at(-1),b=es[(i+1)%es.length].p[0];
    ring.push(e);
    if(dist(a,b)<=1e-6)continue;
    if(!closed||dist(a,b)>1+1e-6)return;
    if(!link.base.some((v,k)=>dist(a,v)<1e-6&&dist(b,link.base[(k+1)%link.base.length])<1e-6))return;
    if(!link.refs.some((r,k)=>dist(a,r.p.at(-1))<1e-6&&dist(b,link.refs[(k+1)%link.refs.length].p[0])<1e-6))return;
    ring.push({bridge70:true,p:cp([a,b])});
  }
  const p=ring.flatMap(e=>e.p.slice(0,-1));
  if(!validPoly(p)||Math.sign(sgnArea(p))!==Math.sign(sgnArea(link.base)))return;
  const next=wrapped&&!closed?linkedAlign198(link.base,{es,p}):{es:ring,p,link:w41Link(es.map(e=>e.p),es,p)};
  if(!next.link)return;
  if(ring.length!==es.length){
    if(link.autoClosure11&&!link.gapsMM&&ring.at(-1).bridge70)next.link.autoClosure11=true;
    else next.link.gapsMM=true;
  }
  for(const [o,points] of pending)o.p=points;
  ctx.gap68=Math.max(ctx.gap68||0,maxGap);
  return next;
}

export function patchLinkedReplacement68(html){
  function replace(a,b){
    if(html.split(a).length!==2)throw Error('linked-replacement68: '+a);
    html=html.replace(a,()=>b);
  }
  replace('let authored=next.es.flatMap(e=>nodeCoords90(e.o)', 'let authored=next.es.filter(e=>!e.bridge70).flatMap(e=>nodeCoords90(e.o)');
  replace('function linkedPick198(o){',linkedReplacement68+'\nfunction linkedPick198(o){');
  replace('let old=link.base,candidates=linkedCandidates198;',`if(linkedBaseline197&&!linkedChoices198.has(o.id)){
    const direct=linkedReplacement68(o,items,linkedBaseline197);
    if(direct)return direct;
  }
  let old=link.base,candidates=linkedCandidates198;`);
  replace('return {items:cp(items),id,changed:[...ids65],scope:[...scope]};','return {items:cp(items),id,changed:[...ids65],scope:[...scope],gap68:linkedBaseline197?.gap68||0};');
  replace("status.style.color='#b6e8dd';result=staged;",`if(staged.gap68>1e-6)status.textContent+=' Se ajustaron uniones de hasta '+(staged.gap68*10).toFixed(2)+' mm en los trazos nuevos.';
  status.style.color='#b6e8dd';result=staged;`);
  return html;
}
