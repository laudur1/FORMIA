import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import editor from '../cloudflare/atelier.mjs';

function setup(extra={}){
 const ctx={drag:null,planEdit41:null,grading58:null,$:()=>null,phase:null,curveNodes:[],nodeAnchor:null,draft:null,
  wf:{k:'extract',edges:[],points:[]},tool:'select',document:{documentElement:{lang:'es'}},
  choose(t){ctx.tool=t;ctx.wf=null},confirm(){return false},linkedNotice63(){ctx.warned=true},...extra};
 const a=editor.indexOf('function linkedReady63()'),b=editor.indexOf('function linkedOpen196()',a);
 assert.ok(a>0&&b>a);
 runInNewContext(editor.slice(a,b),ctx);
 return ctx;
}
test('El editor y la comparación liberan herramientas inactivas',()=>{
 for(const k of ['extract','seam','splitExact']){
  const s=setup({wf:{k,edges:[],points:[]}});
  assert.equal(s.linkedReady63(),true);assert.equal(s.wf,null);
 }
 assert.match(editor,/function linkedOpen196\(\)[^]*?if\(\$\('linked196'\)\|\|!linkedReady63\(\)\)return/);
 assert.match(editor,/function linkedCompare197\(\)\{[^]*?if\(!linkedReady63\(\)\)return/);
});
test('Conserva los tramos pendientes al cancelar y bloquea un arrastre activo',()=>{
 const s=setup({wf:{k:'extract',edges:[1]}});
 assert.equal(s.linkedReady63(),false);assert.deepEqual(s.wf.edges,[1]);
 s.confirm=()=>true;assert.equal(s.linkedReady63(),true);assert.equal(s.wf,null);
 const busy=setup({drag:{kind:'move'}});
 assert.equal(busy.linkedReady63(),false);assert.equal(busy.warned,true);
});
