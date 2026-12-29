import assert from 'node:assert/strict';
import html from '../cloudflare/atelier.mjs';
assert(!html.includes('id="d34sample"'));
for(const id of ['d34guide','d34sourceScale','d34convert','d34custom','d34check','d34controls','d34detectInk','d34inkReviewed'])assert(html.includes('id="'+id+'"'),id);
for(const marker of ['function digital38Calibration(','function digital38TraceInk(','function digital38ScanInk(','async function detectInk()','function digital34Insert(data)','function cadDxfParse(raw)','Fotografía el molde y un papel de referencia; selecciona la escala original'])assert(html.includes(marker),marker);
assert(html.includes('quality.factor||1'));assert(html.includes('outputFactor:quality.outputFactor||1'));
console.log('PASS exact editor assembly: calibration, capture guide, internal strokes, existing CAD converter, manual and no practice button');
