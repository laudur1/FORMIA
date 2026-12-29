import assert from 'node:assert/strict';
import {digitizationCoreSource} from '../cloudflare/digitization-core.mjs';
const {digital38Calibration:calibrate,digital38TraceInk:trace}=await import('data:text/javascript;base64,'+Buffer.from(digitizationCoreSource+'\nexport {digital38Calibration,digital38TraceInk};').toString('base64'));
const square=[{x:10,y:10},{x:110,y:10},{x:110,y:110},{x:10,y:110}];
const physical=p=>({x:(p.x-10)/10,y:(110-p.y)/10});
const H={p:[{x:200,y:150},{x:440,y:150}],known:48},V={p:[{x:200,y:150},{x:200,y:350}],known:40};
let q=calibrate(physical,square,[H,V],'2',true);assert(q.ok);assert.equal(q.outputFactor,2);assert.equal(q.checks[0].measured,48);assert.equal(q.checks[1].measured,40);
q=calibrate(physical,square,[H,V],'2',false);assert(q.ok);assert.equal(q.outputFactor,1);
q=calibrate(physical,square,[{...H,known:96},{...V,known:80}],'4',true);assert(q.ok&&q.outputFactor===4);
q=calibrate(physical,square,[{...H,known:24},{...V,known:20}],'1',true);assert(q.ok&&q.outputFactor===1);
q=calibrate(physical,square,[H,V],'unknown',true);assert(q.ok&&q.factor===2&&q.checks[0].anchor===true&&q.independent===1);
q=calibrate(physical,square,[H,{...V,known:42}],'unknown',true);assert(!q.ok&&q.reason==='mismatch');
q=calibrate(physical,square,[H,V],'4',true);assert(!q.ok&&q.reason==='mismatch');
q=calibrate(physical,square,[H],'2',true);assert(q.ok&&q.independent===1);
q=calibrate(physical,square,[H,{p:[{x:180,y:160},{x:420,y:160}],known:48}],'2',true);assert(q.ok&&!q.nonparallel);
q=calibrate(physical,square,[H,V,{...H,p:H.p.slice().reverse()}],'2',true);assert(!q.ok&&q.reason==='duplicate');
q=calibrate(physical,square,[{p:[square[0],square[1]],known:20},V],'2',true);assert(!q.ok);
q=calibrate(physical,square,[H,V],'',true);assert(!q.ok);
q=calibrate(physical,square,[{...H,known:72},{...V,known:60}],'3',true);assert(q.ok&&q.outputFactor===3);
for(const scale of ['1','2','4','3']){let x=calibrate(physical,square,[],scale,true);assert(x.ok&&x.outputFactor===+scale&&x.reason==='reference');x=calibrate(physical,square,[],scale,false);assert(x.ok&&x.outputFactor===1);}
q=calibrate(physical,square,[],'unknown',true);assert(!q.ok&&q.reason==='missing');
q=calibrate(physical,square,[],'unknown',false);assert(q.ok&&q.outputFactor===1&&q.factor===null);
q=calibrate(physical,square,[H],'unknown',true);assert(q.ok&&q.factor===2&&q.independent===0);
q=calibrate(physical,square,[{...H,known:50}],'2',true);assert(!q.ok&&q.reason==='mismatch');
q=calibrate(null,square,[],'2',true);assert(!q.ok);
console.log('PASS known scales without controls, unknown scale with one guide (keep original without guides), optional controls, invalid dimensions, duplicate and mismatch');
const w=240,h=240,rgba=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++)rgba.set([250,248,239,255],i*4);
const set=(x,y,c=[30,32,40,255])=>rgba.set(c,(y*w+x)*4);
const poly=[{x:20,y:20},{x:220,y:20},{x:220,y:220},{x:20,y:220}];
assert.equal(trace(rgba,w,h,poly).paths.length,0);
for(let y=50;y<=52;y++)for(let x=35;x<200;x++)set(x,y);
for(let x=110;x<=112;x++)for(let y=30;y<190;y++)set(x,y);
for(let x=40;x<190;x++){let y=Math.round(120+12*Math.sin(x/18));for(let z=-1;z<=1;z++)set(x,y+z,[10,70,200,255])}
for(let y=30;y<210;y++)set(4,y); // outside
for(let y=20;y<220;y++)set(20,y); // boundary
const t=trace(rgba,w,h,poly);
assert(t.paths.length>=5&&!t.limited);assert(t.paths.some(p=>p.p.length>5),'curved line');
assert(t.paths.every(p=>p.p.every(v=>v.x>22&&v.x<218&&v.y>22&&v.y<218)),'only interior');
assert(t.paths.some(p=>Math.abs(p.p[0].y-51.5)<2&&Math.abs(p.p.at(-1).y-51.5)<2),'horizontal line retained');
assert(t.paths.some(p=>Math.abs(p.p[0].x-111.5)<2&&Math.abs(p.p.at(-1).x-111.5)<2),'vertical line retained');
console.log('PASS blank, intersecting straight lines, colored curve, outside and outline ignored; paths:',t.paths.length);
