import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import editor from '../cloudflare/atelier.mjs';

const P=(x,y)=>({x,y}),sub=(a,b)=>P(a.x-b.x,a.y-b.y);
const context={P,sub,EPS:1e-6,cp:structuredClone,dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
  dot:(a,b)=>a.x*b.x+a.y*b.y,add:(a,b)=>P(a.x+b.x,a.y+b.y),mul:(a,t)=>P(a.x*t,a.y*t),
  wPaths:o=>[o],w41Sig:o=>o.sig};
for(const key of ['projection','cadAt','w41PathMetrics','w41Param','w41Slice']){
  const i=editor.indexOf('function '+key+'(');
  runInNewContext(editor.slice(i,editor.indexOf('\n',i)),context);
}
runInNewContext(editor.slice(editor.indexOf('function linkedRetie64('),editor.indexOf('function linkedBaseGroups197(')),context);
const line=(id,p)=>({id,t:'line',p,start:0,end:1,i:0,sig:'old'});

test('el extremo anterior se convierte en unión interior al alargar el bajo',()=>{
 const side=line(1,[P(30,0),P(30,-50)]), hem=line(2,[P(30,-50),P(0,-50)]);
 context.items=[side,{...hem,p:[P(35,-50),P(-5,-50)],sig:'new'}];
 context.linkedRetie64([side,hem]);
 assert.equal(hem.start,5/40);
 assert.equal(hem.p[0].x,30);
});
test('mantiene el cruce si el costado sobrepasa la línea compartida',()=>{
 const side=line(1,[P(27,0),P(27,-50)]),hem={...line(2,[P(27,-50),P(0,-50)]),start:.1};
 context.items=[{...side,p:[P(27,0),P(29,-52)],sig:'new'},{...hem,p:[P(30,-50),P(0,-50)]}];
 context.linkedRetie64([side,hem]);
 assert.ok(context.dist(side.p.at(-1),hem.p[0])<1e-6);
 assert.equal(side.end,50/52);
});
test('incorpora y retira un nodo sin desplazar el molde extraído',()=>{
 const base=[P(0,0),P(10,0),P(10,10),P(0,10)],refs=base.map((a,i)=>line(i+1,[a,base[(i+1)%4]]));
 const map=q=>P(q.x+20,q.y),o={id:9,p:base.map(map),planLink41:{base,refs}};
 Object.assign(context,{items:[...refs,o,{source:9,t:'point',editOrigin41:8,p:[P(30,6)]}],
   w41Transform:()=>({map}),nodeCoords90:v=>v.p,nodeMap90:p=>p.map((_,i)=>i),
   validPoly:()=>true,clean:p=>p,linkedMaps198:new Map(),linkedCorrespond198:()=>({}),linkedMargin198:()=>{}});
 const before=new Map([[9,structuredClone(o)]]);
 context.linkedNodes67([9],before);
 assert.equal(o.p.length,5);
 assert.equal(o.p[2].x,30);
 assert.equal(o.p[2].y,6);
 context.items.pop();
 context.linkedNodes67([9],before);
 assert.equal(o.p.length,4);
});
