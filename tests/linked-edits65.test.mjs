import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import editor from '../cloudflare/atelier.mjs';

const ctx={w41Sig:o=>JSON.stringify(o.p),geo:o=>o,
  sgnArea:p=>p[1].x*p[2].y,w40Inside:(v,p)=>v.x>=0&&v.y>=0&&v.x<=p[1].x&&v.y<=p[2].y,
  cadAt:(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})};
const start=editor.indexOf('function linkedMarks65(');
assert.ok(start>0);
runInNewContext(editor.slice(start,editor.indexOf('function linkedStage196(',start)),ctx);
const rect=w=>[{x:0,y:0},{x:w,y:0},{x:w,y:50},{x:0,y:50}];

test('internal additions, moves and removals count even with unchanged outlines',()=>{
  const a={id:8,source:2,p:[{x:1,y:5}]},b={...a,p:[{x:3,y:6}]};
  for(const [from,to] of [[[],[a]],[[a],[b]],[[b],[]]])assert.deepEqual([...ctx.linkedMarks65(from,to)],[2]);
  assert.equal(ctx.linkedMarks65([a],[structuredClone(a)]).size,0);
});
test('suggest a unique external extension, never an adjacent family or internal cut',()=>{
  const old={t:'line',id:1,p:rect(27).slice(0,2)}, extra={t:'line',id:4,p:rect(34).slice(1,3)};
  const root={planLink41:{base:rect(27),refs:[{id:1,sig:ctx.w41Sig(old)}]}};
  const c={ids:new Set([1,4]),p:rect(34)},other={...c,ids:new Set([1,2,4])};
  const pick=cs=>ctx.linkedExpansion65(root,[old,extra],new Set([1,2]),cs);
  assert.equal(pick([other,c]),1);
  assert.equal(pick([other]),null);
  assert.equal(pick([c,c]),null);
  extra.p=rect(12).slice(1,3);
  assert.equal(pick([c]),null);
});
