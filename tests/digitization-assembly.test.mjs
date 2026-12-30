import assert from 'node:assert/strict';
import html from '../cloudflare/atelier.mjs';
for(const id of ['d34sample','d34trace','d34detectInk','d34inkReviewed','d34markType','d34review'])assert(!html.includes('id="'+id+'"'),id);
for(const id of ['d34guide','d34sourceScale','d34convert','d34custom','d34check','d34controls','d34resultInfo','d34toggleImage','d34retry','d34preferred','d34sensitivity'])assert(html.includes('id="'+id+'"'),id);
for(const marker of ['function digital38Calibration(','function digital38TraceInk(','function digital41Vectorize(','async function digital41ScanImage(','async function vectorize(force=false)','function digital34Insert(data)','function cadDxfParse(raw)','Fotografía el molde y un papel de referencia'])assert(html.includes(marker),marker);
assert(html.includes('quality.factor??null'));assert(html.includes('outputFactor:quality.outputFactor||1'));
console.log('PASS exact editor assembly: calibration, capture guide, internal strokes, existing CAD converter, manual and no practice button');

import {digitizationCoreSource} from '../cloudflare/digitization-core.mjs';
import vm from 'node:vm';
const a=html.indexOf('function digital38Calibration('),b=html.indexOf('// V34 — guided raster digitization.',a);
const executable=html.slice(a,b);
assert(!executable.includes('__name'), 'No esbuild name helpers in browser source');
assert(executable.includes('function digital41Vectorize('));
assert(digitizationCoreSource.includes(executable.trim().slice(0,100)));
const context=vm.createContext({});
vm.runInContext(executable,context);
const result=vm.runInContext("digital38Calibration(p=>p,[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}],[],'4',true)",context);
assert(result.ok&&result.outputFactor===4);
assert(html.includes('id="d34optionalControls"')&&html.includes('translate.isKnown='));
console.log('PASS browser-source isolation (no Worker bundler helper), executable calibration with no controls and localized error gateway');
for(const id of ['d34detectRef','d34rawleft','d34rawright','d34rawup','d34rawdown','d34previewleft','d34previewright','d34previewup','d34previewdown','d34pzoomReset'])assert(html.includes('id="'+id+'"'),id);
assert(html.includes('function digital40FindReference(')&&html.includes('function digital40Zoom(')&&html.includes('function digital40Reference('));
assert(html.includes('queuePaint(isRaw?1:2)')&&html.includes('min-height:clamp(400px,calc(95vh - 245px),920px)'));
assert(html.includes('id="d34rw" type="number" min=".5" max="100" step=".1" placeholder="10"'));
console.log('PASS enlarged dual views, independent arrows and zoom, automatic square detection, explicit physical dimensions');

assert(html.includes('function maybeAuto()')&&html.includes('resultCurves++')&&html.includes('splineV22:true')&&html.includes('vectorCache?.key===key'));
console.log('PASS automated vectorization, native curves and cached scale changes, no tracing controls');

// The new node pass preserves original coordinates, links exactly at
// intersections and leaves non-intersecting lines alone. The solid/editable
// flag is limited to newly digitalized construction traces.
const joinsStart=html.indexOf('function digital46JoinNodes(paths)');
const joinsEnd=html.indexOf('function digital34Geometry(',joinsStart);
assert(joinsStart>=0&&joinsEnd>joinsStart);
const joinContext=vm.createContext({});
vm.runInContext(html.slice(joinsStart,joinsEnd),joinContext);
const joins=vm.runInContext("digital46JoinNodes([{p:[{x:0,y:0},{x:10,y:0}],closed:false},{p:[{x:5,y:-4},{x:5,y:6}],closed:false},{p:[{x:0,y:8},{x:10,y:8}],closed:false}])",joinContext);
assert.equal(joins[0].p.length,3);assert.equal(joins[1].p.length,3);assert.equal(joins[2].p.length,2);
assert.equal(joins[0].p[1].x,5);assert.equal(joins[0].p[1].y,0);
assert.equal(joins[1].p[1].x,5);assert.equal(joins[1].p[1].y,0);
assert(html.includes("o.digitalTrace46=true;if(o.p.length===2)o.t='line'"));
assert(html.includes("!o.digitalTrace46&&o.source!=null&&owners.has(o.source)"));
console.log('PASS exact intersection nodes, solid construction and scoped editability');
