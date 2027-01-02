// Insert attached points and ends of internal strokes into their own edge.
// Start with the unsplit source interval when an attachment goes away.
function linkedNodes67(roots,before){
  const byId=new Map(items.map(o=>[o.id,o]));
  for(const key of roots){
    const o=byId.get(key),link=o.planLink41;
    if(!link||o.planFold108||link.autoClosure11||link.gapsMM)continue;
    const marks=items.filter(v=>v.source===key&&v.editOrigin41!=null&&['point','line','poly'].includes(v.t));
    if(!marks.length&&!link.refs.some(r=>r.nodes67))continue;
    const frame=w41Transform(link.base,o.p),old=cp(o),p=[],groups=[],refs=cp(link.refs);
    const attached=[];
    for(const m of marks)for(const q of [m.p[0],m.p.at(-1)])attached.push(q);
    for(const r of refs){
      const source=byId.get(r.id);
      if(source?.t==='line'){
        const span=w41Slice(wPaths(source)[r.i].p,r.start,r.end);
        const a=span[0],b=span.at(-1),u=sub(b,a),l=dot(u,u),A=frame.map(a),B=frame.map(b);
        const cuts=[];
        for(const q of attached){
          const t=dot(sub(q,A),sub(B,A))/l;
          if(t>1e-7&&t<1-1e-7&&dist(cadAt(A,B,t),q)<1e-5)cuts.push(t);
        }
        if(cuts.length||r.nodes67){
          cuts.sort((x,y)=>x-y);
          r.p=[a,...cuts.filter((t,i)=>!i||t-cuts[i-1]>1e-7).map(t=>cadAt(a,b,t)),b];
          if(cuts.length)r.nodes67=true;else delete r.nodes67;
        }
      }
      groups.push(r.p.slice(0,-1).map(q=>p.push(q)-1));
    }
    if(p.length===link.base.length&&p.every((q,i)=>dist(q,link.base[i])<1e-7))continue;
    if(!validPoly(clean(p)))throw Error('Revisa las uniones del contorno de '+o.name);
    const kept=nodeCoords90(o);
    o.p=p.map(frame.map);o.edgeGroups=groups;o.planLink41={...link,base:cp(p),refs};
    o.userNodes84=nodeMap90(o.p,kept.concat(attached));
    const correspondence=(v)=>linkedCorrespond198(v.planLink41.base,p,v.planLink41.refs,refs);
    linkedMaps198.set(key,correspondence(old));linkedMargin198(o,old.p,old.edgeGroups);
    linkedMaps198.set(key,correspondence(before.get(key)));
  }
}

function linkedHighlight67(svg,prior,next,originals,after){
  const nodes=(o,scene)=>nodeCoords90(o).concat(scene.filter(m=>m.source===o.id&&m.p?.length&&(m.editOrigin41!=null||m.gradeIndustrial26?.role==='mark'&&m.t!=='grain')).flatMap(m=>[m.p[0],m.p.at(-1)]));
  const old=nodes(prior,originals),now=nodes(next,after);
  const r=Math.max(svg.viewBox.baseVal.width,svg.viewBox.baseVal.height)*.019;
  function draw(points,others,color,label){
    const coord=q=>q.x.toFixed(5)+','+q.y.toFixed(5);
    const existing=new Set(others.map(coord));
    const changed=[...new Map(points.map(q=>[coord(q),q])).values()].filter(q=>!existing.has(coord(q)));
    for(const q of changed){
      const n=document.createElementNS(svg.namespaceURI,'circle');
      n.setAttribute('cx',q.x);n.setAttribute('cy',-q.y);n.setAttribute('r',r);
      n.setAttribute('fill',color);n.setAttribute('stroke','#091b2d');n.setAttribute('stroke-width',r*.32);
      const title=document.createElementNS(svg.namespaceURI,'title');title.textContent=label;n.append(title);svg.append(n);
    }
  }
  draw(old,now,'#ff8383','Nodo anterior');draw(now,old,'#58efad','Nodo nuevo');
}

export function patchLinkedNodes67(html){
  function replace(a,b){
    if(html.split(a).length!==2)throw Error('linked-nodes67: '+a);
    html=html.replace(a,()=>b);
  }
  replace('function linkedBaseGroups197(os)',[linkedNodes67,linkedHighlight67,'function linkedBaseGroups197(os)'].join('\n'));
  replace("const ctx=linkedDraft197;if(!ctx||$('linkedCompare197'))return;if(!linkedReady63())return;", "const ctx=linkedDraft197;if(!ctx||$('linkedCompare197'))return;if(!linkedReady63())return;linkedChoices198.clear();");
  replace('linkedLines66(roots,before);const graded156=', '{linkedLines66(roots,before);linkedNodes67(roots,before)}const graded156=');
  replace('linkedSvg197(card,picture(o,a,','const svg67=linkedSvg197(card,picture(o,a,');
  replace('{height:200});let A=bbox(o.p),B=bbox(q.p);','{height:255});linkedHighlight67(svg67,o,q,originals,after);let A=bbox(o.p),B=bbox(q.p);');
  replace("el('h3',body,'Patrones extraídos y todas sus tallas');", "el('h3',body,'Patrones extraídos y todas sus tallas');el('p',body,'Nodos modificados · Rojo = antes · Verde = después');");
  replace("const g=geo(m);out.push({p:g.p,closed:g.closed,color:'#e4f2fb'})","const g=geo(m);out.push({p:g.p,closed:g.closed,color:m.editOrigin41!=null?'#58efad':'#e4f2fb'})");
  replace("const after=staged?.items||source;el('h3',body,", "const after=staged?.items||source;if(error){const alert=el('p',body,error);alert.style.color='#ffbdb4';alert.setAttribute('role','alert')}el('h3',body,");
  replace("error?'Sin propuesta válida':'Sin cambio de contorno'", "error?'Vista del molde anterior':'Sin cambios'");
  return html;
}
