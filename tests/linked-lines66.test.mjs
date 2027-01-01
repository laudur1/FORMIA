import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import editor from '../cloudflare/atelier.mjs';

const P=(x,y)=>({x,y});
const ctx={sub:(a,b)=>P(a.x-b.x,a.y-b.y),add:(a,b)=>P(a.x+b.x,a.y+b.y),
  mul:(a,t)=>P(a.x*t,a.y*t),dot:(a,b)=>a.x*b.x+a.y*b.y,cr:(a,b)=>a.x*b.y-a.y*b.x,
  dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),w41Sig:o=>JSON.stringify(o.p)};
for(const name of ['projection','cadAt','w40Inside']){
  const i=editor.indexOf('function '+name+'(');
  runInNewContext(editor.slice(i,editor.indexOf('\n',i)),ctx);
}
runInNewContext(editor.slice(editor.indexOf('function linkedIntervals66('),editor.indexOf('function linkedMarks65(')),ctx);
const ring=[P(0,0),P(10,0),P(10,10),P(7,10),P(7,3),P(2,3),P(2,10),P(0,10)];
const xs=(y)=>Array.from(ctx.linkedIntervals66([P(-5,y),P(15,y)],ring),p=>Array.from(p,q=>q.x));
test('una línea atraviesa dos tramos de un molde cóncavo',()=>assert.deepEqual(xs(5),[[0,2],[7,10]]));
test('descarta bordes coincidentes y líneas exteriores',()=>{
  assert.deepEqual(xs(0),[]);
  assert.deepEqual(xs(12),[]);
  assert.deepEqual(xs(1),[[0,10]]);
});
test('distingue borrar y redibujar con el mismo número de líneas',()=>{
  const line=id=>({id,t:'line',p:[P(1,1),P(2,2)]});
  const diff=ctx.linkedDiff66([line(1),line(2)],new Set([1,2]),[line(3),line(2)]);
  assert.equal(diff.removed[0].id,1);
  assert.equal(diff.added[0].id,3);
  assert.equal(diff.modified.length,0);
});
