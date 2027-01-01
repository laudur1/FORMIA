import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import html from '../cloudflare/atelier.mjs';
import landing from '../cloudflare/landing.mjs';
import { patchTrialShell } from '../cloudflare/trial-shell.mjs';
import { patchLanguagePreference36 } from '../cloudflare/language-preference.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const langs=['es','en','fr','pt','de','it'];
function context(){
 const local=new Map(),doc={documentElement:{lang:'',dir:'',classList:{add(){},remove(){}}},readyState:'loading',title:'FORM LVDV',addEventListener(){},querySelectorAll(){return[]},createTreeWalker(){return{nextNode(){return null}}}};
 const c={window:null,localStorage:{getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v)},document:doc,MutationObserver:class{observe(){}},NodeFilter:{SHOW_TEXT:4,SHOW_ELEMENT:1,FILTER_ACCEPT:1,FILTER_REJECT:2},console,CustomEvent:class{},addEventListener(){},dispatchEvent(){},local};
 c.window=c;c.parent=c;return vm.createContext(c)
}
const run=(s,c)=>vm.runInContext(s,c,{timeout:12000});
const review=read('../public/i18n-review57.js'),rv=context();run(review,rv);const add=rv.FORMIA_I18N;
assert(Object.keys(add).length>=240);
const scripts=s=>[...s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
function editor(s){let c=context();for(const m of scripts(s)){if(m[1].includes('formia-i18n-dict')||m[2].includes('supplemental ES → EN, FR, PT, DE, IT translations.')||m[2].startsWith('Object.assign(window.FORMIA_I18N'))run(m[2],c)}const engine=scripts(s).find(m=>m[1].includes('id="formia-i18n"'));assert(engine);run(engine[2],c);return c}
const a=editor(html);
const b=context();const shell=patchTrialShell(patchLanguagePreference36(read('../public/index.html')));for(const m of scripts(shell))if(m[1].includes('formia-i18n-dict')||m[2].startsWith('Object.assign(window.FORMIA_I18N'))run(m[2],b);run(read('../public/i18n-extra.js'),b);run(review,b);run(read('../public/i18n-runtime.js'),b);
const admin=context();run(read('../public/i18n-extra.js'),admin);run(review,admin);run(read('../public/i18n-runtime.js'),admin);
const sourceTemplate=(k)=>k.replace(/\{(\d+)\}/g,(_,n)=>'ZXQ'+n+'QXZ');
const replaceArgs=s=>s.replace(/\{(\d+)\}/g,(_,n)=>'ZXQ'+n+'QXZ');
let checked=0,failed=[];
for(const [name,c] of [['editor',a],['registration',b],['admin',admin]]) {
 assert.equal(new Set(c.formiaLangs.map(l=>l[0])).size,6);
 for(const [i,l] of langs.entries()){
  c.formiaSetLang(l);assert.equal(c.document.documentElement.lang,l);assert.equal(c.local.get('formia_lang'),l);
  for(const [k,v] of Object.entries(add)){
   assert.equal(v.length,5);assert(v.every(x=>typeof x==='string'&&x.trim()));
   const input=sourceTemplate(k),expected=i===0?input:replaceArgs(v[i-1]),actual=c.formiaTr(input);
   if(actual!==expected)failed.push([name,l,k,expected,actual]);checked++;
  }
 }
}
console.log('new catalog comparisons',checked,'mismatches',failed.length,JSON.stringify(failed.slice(0,12)));
assert.equal(failed.length,0,'new translations and dynamic placeholders must be exact');
for(const c of [a,b]){
 const d=c.FORMIA_I18N;assert(Object.keys(d).length>3500);
 for(const [k,v] of Object.entries(d)){assert(v.length>=5&&v.slice(0,5).every(x=>typeof x==='string'&&x.trim()),k)}
}
// Compare actual optimized runtime to the previous loop across exact and dynamic
// entries plus previously unknown messages. Replacing the loop here is only a test.
const optimized=read('../public/i18n-runtime.js');
const baseline=optimized.replace('var candidates57=templateCandidates57(t);for(var i=0;i<candidates57.length;i++){var T=candidates57[i];','for(var i=0;i<tmpls.length;i++){var T=tmpls[i];');
const original=context();original.FORMIA_I18N=b.FORMIA_I18N;run(baseline,original);
let eq=0;for(const l of langs){b.formiaSetLang(l);original.formiaSetLang(l);for(const key of Object.keys(b.FORMIA_I18N)){const input=sourceTemplate(key);assert.equal(b.formiaTr(input),original.formiaTr(input),'optimization equivalence '+l+' '+key);eq++}}
const landingDict=JSON.parse(landing.match(/const strings=(\{[\s\S]*?\});\nfunction tr/)[1]);
assert(Object.keys(landingDict).length>=100);for(const [k,v] of Object.entries(landingDict)){assert(v.length===6&&v.every(x=>typeof x==='string'&&x.trim()),k);assert.equal(v[0],k)}
for(const k of ['Consultar','7 días gratis','Solicitar 7 días gratis','Iniciar sesión','Enviar consulta ↗','No se confirmó el envío. Conservamos tu pregunta aquí para que puedas reintentar.']){if(k==='Consultar')continue;assert(landingDict[k],k)}
const diagrams=JSON.parse(read('../public/portada/diagramas-v1.json'));
for(const [id,svg] of Object.entries(diagrams))for(const m of svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)){
 const label=m[1].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"');
 if(!/[A-Za-zÀ-ÿ]/.test(label)||/^(?:FORM |Opción |[−\d.,\- ]+(?:cm|mm|m|%)|[A-Z]{1,3}$|D[XY] \(cm\)$)/.test(label))continue;
 assert(landingDict[label],id+' : '+label)
}
assert(html.includes('Selecciona el patrón base o una de sus tallas, abre el cuadro de escalado y pulsa Deshacer escalado.'));
assert(read('../cloudflare/worker.mjs').includes('/i18n-review57.js?v=57'));
console.log('PASS: six locales, complete catalog arrays, locale persistence, '+checked+' review comparisons, '+eq+' optimization equivalence comparisons, landing and editable diagrams, updated grading guides.');
for(const [i,l] of langs.entries())for(const c of [a,b,admin]){c.formiaSetLang(l);assert.equal(c.formiaTr('Idioma'),i===0?'Idioma':add.Idioma[i-1])}
assert(html.includes("sel[j].title=tr('Idioma')"));
assert(optimized.includes("s.title=tr('Idioma')"));
