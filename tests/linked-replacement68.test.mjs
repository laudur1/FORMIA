import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import editor from '../cloudflare/atelier.mjs';

const P=(x,y)=>({x,y});
const ctx={cp:structuredClone,dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
 sub:(a,b)=>P(a.x-b.x,a.y-b.y),dot:(a,b)=>a.x*b.x+a.y*b.y,
 cadAt:(a,b,t)=>P(a.x+t*(b.x-a.x),a.y+t*(b.y-a.y)),
 w41Sig:o=>JSON.stringify(o.p),validPoly:p=>p.length>=4,
 sgnArea:p=>p.reduce((a,q,i)=>{const v=p[(i+1)%p.length];return a+q.x*v.y-q.y*v.x},0),
 w41Link:(paths,es,p)=>({base:p,refs:es.map(e=>e.o.id)})};
runInNewContext(editor.slice(editor.indexOf('function linkedReplacement68('),editor.indexOf('function linkedPick198(')),ctx);
function setup(gap,duplicate=false){
 const line=(id,a,b)=>({id,t:'line',p:[a,b]});
 const base=[P(0,0),P(30,0),P(30,-50),P(0,-50)];
 const refs=base.map((v,i)=>{const o=line(i+1,v,base[(i+1)%4]);return {...o,sig:ctx.w41Sig(o)}});
 const piece={id:240,planLink41:{base,refs}};
 const scene=[refs[0],refs[2],line(5,P(3,0),P(3,-50)),line(6,P(27,0),P(27,-50)),
  line(7,P(-6,-50),P(0,0)),line(8,P(-6+gap,-50),P(0,-50)),
  line(9,P(30,0),P(36,-50)),line(10,P(30,-50),P(36,-50))];
 if(duplicate)scene.push(line(11,P(0,0),P(-6,-50)));
 const baseline={baseIds:new Set([1,2,3,4,5,6]),draftIds:new Set(scene.map(o=>o.id))};
 return {scene,baseline,run:()=>ctx.linkedReplacement68(piece,scene,baseline)};
}
test('two deleted sides become four connected edges without borrowing the adjacent pattern',()=>{
 const t=setup(.06),next=t.run();
 assert.deepEqual(Array.from(next.link.refs),[1,9,10,3,8,7]);
 assert.ok(Math.abs(t.baseline.gap68-.06)<1e-8);
 assert.equal(t.scene[4].p[0].x,t.scene[5].p[0].x);
});
test('does not snap a large gap or commit part of an incomplete repair',()=>{
 const t=setup(.5),original=structuredClone(t.scene);
 assert.equal(t.run(),undefined);
 assert.deepEqual(t.scene,original);
});
test('does not choose between ambiguous replacement chains',()=>{
 const t=setup(0,true);
 assert.equal(t.run(),undefined);
});

test('overlapping hem extensions stop at the original corners without shortening the drawing',()=>{
 const t=setup(0);
 t.scene[5].p[1]=P(3,-50);
 t.scene[7].p[0]=P(27,-50);
 const original=structuredClone(t.scene),next=t.run();
 assert.deepEqual(Array.from(next.link.refs),[1,9,10,3,8,7]);
 assert.deepEqual(t.scene,original);
 assert.deepEqual(Array.from(next.link.base,q=>q.x),[0,30,36,30,0,-6]);
});

test('split crossings and count a reversed coincident interval only once',()=>{
 const env={...ctx,EPS:1e-6,cr:(a,b)=>a.x*b.y-a.y*b.x,eq:(a,b)=>ctx.dist(a,b)<1e-6};
 for(const name of ['xJunctionParts','linkedEdges69']){
  const i=editor.indexOf('function '+name+'(');
  runInNewContext(editor.slice(i,editor.indexOf('\n}',i)+2),env);
 }
 const parts=[[P(0,0),P(30,0)],[P(3,0),P(-6,0)],[P(27,-10),P(27,1)]].map((p,id)=>({o:{id},p}));
 const edges=env.linkedEdges69(parts);
 assert.equal(edges.length,6);
 assert.deepEqual(Array.from(edges,e=>e.p.map(q=>q.x).join(':')).sort(),['0:-6','0:3','27:27','27:27','27:30','3:27']);
});

test('linked line preserves a flare but ordinary cardinal snapping still works',()=>{
 const env={linkedDraft197:{},tool:'line',z:8,angleDiff:(a,b)=>Math.min(Math.abs(a-b),360-Math.abs(a-b))};
 const i=editor.indexOf('function snapCardinalPoint(');
 runInNewContext(editor.slice(i,editor.indexOf('\n',i)),env);
 const draw=x=>env.snapCardinalPoint(P(0,0),P(x,-50)).x;
 assert.equal(draw(-6),-6);
 assert.ok(Math.abs(draw(.2))<1e-6);
 env.linkedDraft197=null;
 assert.ok(Math.abs(draw(-6))<1e-6);
});
