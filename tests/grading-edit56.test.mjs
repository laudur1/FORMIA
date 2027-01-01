import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from '../cloudflare/atelier.mjs';
function section(a,b){const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert(i>=0&&j>i,[a,b]);return html.slice(i,j)}
const helpers=`const P=(x,y)=>({x,y}),cp=v=>JSON.parse(JSON.stringify(v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),add=(a,b)=>P(a.x+b.x,a.y+b.y),sub=(a,b)=>P(a.x-b.x,a.y-b.y),mul=(a,k)=>P(a.x*k,a.y*k),dot=(a,b)=>a.x*b.x+a.y*b.y,cr=(a,b)=>a.x*b.y-a.y*b.x,EPS=1e-6;const projection=(q,a,b)=>{const u=sub(b,a),n=dot(u,u),t=n?Math.max(0,Math.min(1,dot(sub(q,a),u)/n)):0;return add(a,mul(u,t))},cadAt=(a,b,t)=>add(a,mul(sub(b,a),t)),visible84=o=>o.userNodes84||o.p.map((_,i)=>i);`;
const e=vm.runInNewContext(helpers+
section('function gradeIndices210(','function gradeNearest26')+
section('function gradeSizeMeta28(','function gradeRenamedStage28')+
section('function gradeUndoStage56(','function gradeFamily26')+
section('function gradeRuleKnots210(','// A true transverse construction')+
section('function gradeProtected210(','function grading58Displace')+
`({P,gradeSmartNodes210,gradeMergeNodes56,gradeTogglePlan56,gradeMakePlan210,gradeDisplace210,gradeRuleValue210,gradeRuleKnots210,gradeUndoStage56})`,{});
const P=e.P, J=x=>JSON.stringify(x);
const p=[P(0,0),P(5,0),P(10,0),P(10,5),P(10,10),P(5,10),P(0,10),P(0,5)],base={id:1,t:'pattern',p};
const smart=e.gradeSmartNodes210(base,'balanced');assert(smart.anchors.includes(0)&&smart.protected.includes(0));assert(!smart.anchors.includes(1));
let edit=e.gradeTogglePlan56(smart.anchors,[],[],1,'add');assert(!edit.error);let result=e.gradeMergeNodes56(p,smart,[],edit.manual,edit.excluded);assert(result.anchors.includes(1));
edit=e.gradeTogglePlan56(result.anchors,edit.manual,edit.excluded,0,'remove');assert(edit.removed);result=e.gradeMergeNodes56(p,smart,[0],edit.manual,edit.excluded);assert(!result.anchors.includes(0),'explicit removal overrides smart corner and old required rule');assert(result.anchors.includes(1));
const reopened=e.gradeSmartNodes210(base,'balanced',[0],edit.manual,edit.excluded);assert.equal(J(reopened.anchors),J(result.anchors),'saved override persists after reopening or linked update');
assert.equal(e.gradeTogglePlan56(result.anchors,edit.manual,edit.excluded,1,'add').error,'unchanged');assert.equal(e.gradeTogglePlan56(result.anchors,edit.manual,edit.excluded,0,'remove').error,'unchanged');
const restored=e.gradeTogglePlan56(result.anchors,edit.manual,edit.excluded,0,'add');assert(e.gradeMergeNodes56(p,smart,[],restored.manual,restored.excluded).anchors.includes(0));
const tri={id:2,p:[P(0,0),P(10,0),P(0,10)],t:'pattern'},tr=e.gradeSmartNodes210(tri,'all',[],[],[1]);assert.equal(J(tr.anchors),'[0,2]');assert.equal(e.gradeTogglePlan56(tr.anchors,[],[1],0,'remove').error,'minimum');
assert.equal(J(e.gradeSmartNodes210(base,'balanced').anchors),J(smart.anchors),'reset restores smart defaults');
const original=J(p),rules={0:{x:1,y:0},2:{x:3,y:0},4:{x:3,y:2},6:{x:1,y:2}},plan=e.gradeMakePlan210(p,smart.anchors);
const added=e.gradeMergeNodes56(p,smart,[],[1],[]),newRules=Object.fromEntries(added.anchors.map(i=>[i,e.gradeRuleValue210(p,rules,plan,i)]));
assert.equal(J(e.gradeDisplace210(p,newRules,e.gradeMakePlan210(p,added.anchors))),J(e.gradeDisplace210(p,rules,plan)),'adding a node keeps current displacement field');
const removed=e.gradeMergeNodes56(p,smart,[0],[],[0]);const nextRules=Object.fromEntries(removed.anchors.map(i=>[i,e.gradeRuleValue210(p,rules,plan,i)]));assert(!Object.hasOwn(nextRules,0));assert.equal(J(p),original,'manual edits never alter source contour');
const prior={...base,size:'M',industrial127:{size:'M',qty:1},grade58Table:{base:'M',baseBefore56:{hadSize:true,size:'38'},targets:[{name:'L'},{name:'S'}]}};
const originalMark={id:3,t:'dart',source:1,p:[P(1,0),P(2,1),P(3,0)]},sizeL={...base,id:10,grade58Source:1,size:'L'},sizeS={...base,id:11,grade58Source:1,size:'S'},seam={id:12,source:10,t:'seam',p},notch={id:13,source:12,cutSource:12,t:'notch',p:[P(0,0),P(1,0)]},other={...base,id:20},otherSize={...base,id:21,grade58Source:20,size:'L'},otherMark={id:22,source:21,t:'pointMark',p:[P(2,2)]};
const scene=[prior,originalMark,sizeL,sizeS,seam,notch,other,otherSize,otherMark],snapshot=J(scene),stage=e.gradeUndoStage56(prior,scene);
assert.equal(stage.rootCount,2);assert.deepEqual(Array.from(stage.items,x=>x.id),[1,3,20,21,22]);assert.equal(stage.base.size,'38');assert.equal(stage.base.industrial127.size,'38');assert(!stage.base.grade58Table);assert.equal(J(stage.base.p),J(p));assert.equal(J(scene),snapshot);assert.strictEqual(stage.items[1],originalMark);assert.strictEqual(stage.items[3],otherSize);
assert.equal(e.gradeUndoStage56(other, [other]),null);
const legacy={...base,size:'M',grade58Table:{base:'M'}};assert.equal(e.gradeUndoStage56(legacy,[legacy]).base.size,'M','legacy base size not guessed');
const absent={...base,size:'M',grade58Table:{baseBefore56:{hadSize:false}}};assert(!Object.hasOwn(e.gradeUndoStage56(absent,[absent]).base,'size'));
assert(html.includes('data-node-action56="add"')&&html.includes('data-node-action56="remove"')&&html.includes('id="gradeUndoApplied56"'));
assert(html.includes('remember();items=stage.items;selected=new Set([stage.base.id])'));
assert(html.includes('automaticNodes56.set(nextMode,automatic)'));
assert(html.indexOf('"Deshacer escalado":["Undo grading"')>=0&&html.indexOf('"Deshacer escalado":["Undo grading"')<html.indexOf('<script id="formia-i18n">'),'localized controls loaded before translation initialization');
console.log('PASS add/remove all contour references including protected corners, explicit persisted override, minimum two, stable geometry/rules, scoped grading rollback, original metadata and other families intact, UI controls and cached smart selection.');
