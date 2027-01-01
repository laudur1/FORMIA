import assert from 'node:assert/strict';
import {digitizationCoreSource} from '../cloudflare/digitization-core.mjs';
const recover=new Function(digitizationCoreSource+';return digital52RecoverGeometry')();
const P=a=>a.map(([x,y])=>({x,y})),path=(p,curved=false)=>({p:P(p),closed:false,curved});
const reference=P([[700,0],[1000,0],[1000,300],[700,300]]);
const primary={reason:'ok',kind:'drawn',outline:P([[100,0],[600,0],[600,900],[100,900],[100,700],[120,620],[120,300],[100,200]]),paths:[path([[120,30],[120,350]]),path([[120,520],[120,870]]),path([[120,450],[600,450]]),path([[350,100],[350,800]])]};
const alternative={reason:'ok',kind:'drawn',outline:P([[100,0],[600,0],[600,900],[100,900],[100,700],[100,620],[100,300],[100,200]]),paths:[path([[120,30],[120,870]]),path([[100,450],[600,450]]),path([[350,100],[350,800]])]};
assert.equal(recover(primary,null,reference),true);
const repaired=recover(primary,alternative,reference);
assert(repaired.localRecovery52,'independent scan reconstructs lost internal line');
assert.equal(repaired.paths.length,3);
assert(repaired.paths.some(v=>v.p[0].x===120&&v.p[0].y===30&&v.p.at(-1).y===870));
assert(repaired.paths.some(v=>v.p[0].x===100&&v.p[0].y===450&&v.p.at(-1).x===600),'transverse guide reaches corrected contour');
assert.deepEqual(repaired.paths.find(v=>v.p[0].x===350),primary.paths[3]);
assert.equal(recover(alternative,null,reference),false,'normal closed geometry needs no second scan');
assert.equal(recover(primary,{...alternative,paths:[alternative.paths[1]]},reference),primary,'no alternative continuation, no change');
assert.equal(recover(primary,{...alternative,outline:P([[0,0],[700,0],[700,900],[0,900]])},reference),primary,'reject unrelated outline');
assert.equal(recover({...primary,kind:'paper'},alternative,reference).kind,'paper','cut paper unchanged');
console.log('PASS repair of a locally swallowed ruler stroke; genuine parallel line retained, guide meets corrected boundary, unrelated scans rejected, normal path incurs no retry');

// An authentic short crest must remain a hard angle in the actual native
// curve stored in the editor rather than rounding away its terminal leg.
import html from '../cloudflare/atelier.mjs';
const f=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)+a.length));
const nativeSource="const P=(x,y)=>({x,y}),sub=(a,b)=>P(a.x-b.x,a.y-b.y),add=(a,b)=>P(a.x+b.x,a.y+b.y),mul=(a,k)=>P(a.x*k,a.y*k),dot=(a,b)=>a.x*b.x+a.y*b.y,cadAt=(a,b,t)=>add(a,mul(sub(b,a),t));"+f('function splineSegments(','function splineSpeed(')+f('function digital52CurveTrial(','function digital34Geometry(');
const trial=new Function(nativeSource+';return digital52CurveTrial')();
const points=P([[0,100],[50,50],[100,2],[135,10],[140,0]]);
const object=trial(points);
assert(object.splineV22&&object.splitHandles43,'actual spline uses corner-preserving handles');
assert.equal(object.splitHandles43.length,points.length-1);
assert(Math.abs(object.splitHandles43[2][3])<1e-10,'incoming control lies on observed stroke at crest');
assert(Math.abs(object.splitHandles43[3][1])<1e-10,'outgoing control lies on observed short return');
assert(html.includes('const noded=digital46JoinNodes([{p,closed:true},...marks.map')&&html.includes('const trace=digital52CurveTrial(o.p)'),'preview and CAD share the same node and curve pipeline');
assert(html.includes('digital41ScanImage(image,ref,55,preferred,onWorker,1600,false)'));
console.log('PASS hard terminal detail in native spline, shared preview/insertion geometry and one bounded secondary scan');
