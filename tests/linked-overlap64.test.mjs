import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import editor from '../cloudflare/atelier.mjs';

const P=(x,y=0)=>({x,y});
function setup(items) {
  const ctx={items,EPS:1e-8,wPaths:o=>[o],w41Sig:o=>o.sig,
    dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
    sub:(a,b)=>P(a.x-b.x,a.y-b.y),add:(a,b)=>P(a.x+b.x,a.y+b.y),
    dot:(a,b)=>a.x*b.x+a.y*b.y,mul:(a,t)=>P(a.x*t,a.y*t)};
  for(const key of ['projection','cadAt','w41PathMetrics','w41Param','w41Slice']){
    const i=editor.indexOf('function '+key+'(');
    assert.ok(i>0);
    runInNewContext(editor.slice(i,editor.indexOf('\n',i)),ctx);
  }
  runInNewContext(editor.slice(editor.indexOf('function linkedRetie64('),editor.indexOf('function linkedBaseGroups197(')),ctx);
  return ctx;
}
const edge=(id,p,sig='old')=>({id,p,sig,i:0,start:0,end:1});

test('extending a shared hem keeps the neighbouring side at 27 cm, in both directions',()=>{
  const ctx=setup([edge(1,[P(0),P(34)],'new'),edge(2,[P(27),P(27,50)])]);
  for(const rev of [false,true]){
    const a={...edge(1,[P(0),P(27)]),end:.9},b=edge(2,[P(27),P(27,50)]);
    if(rev) for(const r of [a,b]){r.p.reverse();[r.start,r.end]=[r.end,r.start]}
    ctx.linkedRetie64(rev?[b,a]:[a,b]);
    assert.equal(a.p[rev?0:1].x,27);
    assert.equal(a[rev?'start':'end'],27/34);
  }
});
test('moving the inner leg re-slices an unchanged hem',()=>{
  const ctx=setup([edge(1,[P(0),P(30)]),edge(2,[P(29),P(27,50)],'new')]);
  const a={...edge(1,[P(0),P(27)]),end:.9};
  ctx.linkedRetie64([a,edge(2,[P(27),P(27,50)])]);
  assert.equal(a.p.at(-1).x,29);
});
test('two partial references meet at their updated intersection',()=>{
  const ctx=setup([edge(1,[P(0),P(30)]),edge(2,[P(25,-5),P(29,15)],'new')]);
  const a={...edge(1,[P(0),P(27)]),end:.9},b={...edge(2,[P(27),P(27,15)]),start:.25};
  ctx.linkedRetie64([a,b]);
  assert.equal(a.p.at(-1).x,26);
});
test('open construction tails do not break the closed outline',()=>{
  const ctx=setup([]),adj=new Map(),arcs=[],seen=new Set();
  for(const [a,b] of [[1,2],[2,3],[3,1],[3,4],[4,5]]){
    for(const v of [a,b])if(!adj.has(v))adj.set(v,[]);
    adj.get(a).push(arcs.length);adj.get(b).push(arcs.length+1);
    arcs.push({b,rev:arcs.length+1},{b:a,rev:arcs.length});
  }
  ctx.linkedTrim64(adj,arcs,seen);
  assert.deepEqual([...seen].sort(),[6,7,8,9]);
  assert.deepEqual(adj.get(3),[3,4]);
});
