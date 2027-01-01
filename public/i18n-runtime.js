/* FORM LDV · i18n: traduce toda la interfaz (texto, atributos, diálogos, lienzo y archivos) al idioma elegido.
   El texto fuente de la aplicación está en español; el idioma por defecto es inglés. */
(function(){
'use strict';
if(window.formiaTr)return;
var LANGS=[['en','English'],['es','Español'],['fr','Français'],['pt','Português'],['de','Deutsch'],['it','Italiano']];
var IDX={en:0,fr:1,pt:2,de:3,it:4};
var LATIN={en:1,es:1,fr:1,pt:1,de:1,it:1};
var D=window.FORMIA_I18N||{};
var KEY='formia_lang';
function stored(){try{return localStorage.getItem(KEY)}catch(e){return null}}
var lang=window.FORMIA_LANG||stored()||'en';if(!LANGS.some(function(l){return l[0]===lang}))lang='en';
var exact=new Map(),tmpls=[],frags=[],normalized=new Map(),ambiguous=new Set();
function norm(s){return s.normalize('NFC').replace(/\s+/g,' ').trim().toLowerCase()}
function alias(k){var n=norm(k);if(ambiguous.has(n))return;var a=normalized.get(n);if(a&&a!==k){normalized.delete(n);ambiguous.add(n)}else normalized.set(n,k)}
Object.keys(D).forEach(function(k){
  if(/\{\d\}/.test(k)){
    var parts=k.split(/\{(\d)\}/),re='^';
    for(var i=0;i<parts.length;i++)re+=i%2?'([\\s\\S]+?)':parts[i].replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    var lit=k.replace(/\{\d\}/g,'\u0000').split('\u0000').sort(function(a,b){return b.length-a.length})[0];
    if(lit.trim().length>=3)tmpls.push({k:k,re:new RegExp(re+'$'),lit:lit});
  }else{exact.set(k,D[k]);alias(k);if(k.length>=5)frags.push(k)}
});
tmpls.sort(function(a,b){return b.k.trim().replace(/\{\d\}/g,'').length-a.k.trim().replace(/\{\d\}/g,'').length});
// Only examine templates whose literal prefix can match the requested text.
// Merge with leading-placeholder templates in the original priority order.
var templatePrefixes57=new Map(),templateAny57=[],templateCandidatesCache57=new Map();
tmpls.forEach(function(T,i){T.rank57=i;var prefix=T.k.split(/\{\d+\}/,1)[0];if(prefix.length<3){templateAny57.push(T);return}var k=prefix.slice(0,3),a=templatePrefixes57.get(k);if(!a){a=[];templatePrefixes57.set(k,a)}a.push(T)});
function templateCandidates57(t){var k=t.slice(0,3),a=templatePrefixes57.get(k);if(!a)return templateAny57;var cached=templateCandidatesCache57.get(k);if(cached)return cached;var out=[],i=0,j=0;while(i<a.length&&j<templateAny57.length){out.push(a[i].rank57<templateAny57[j].rank57?a[i++]:templateAny57[j++])}out=out.concat(a.slice(i),templateAny57.slice(j));templateCandidatesCache57.set(k,out);return out}

frags.sort(function(a,b){return b.length-a.length});
var fragRe=frags.length?new RegExp('(?<![\\p{L}\\p{N}])(?:'+frags.map(function(k){return k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}).join('|')+')(?![\\p{L}\\p{N}])','gu'):null;
var rev=new Map(),revAmbiguous=new Set(),english=new Set();Object.keys(D).forEach(function(k){var e=D[k][0];if(e&&e!==k&&!/\{\d\}/.test(k)&&!exact.has(e)&&!rev.has(e)){rev.set(e,k);english.add(e)}});Object.keys(D).forEach(function(k){if(/\{\d\}/.test(k))return;D[k].slice(1).forEach(function(e){if(!e||e===k||exact.has(e)||english.has(e)||revAmbiguous.has(e))return;var prev=rev.get(e);if(prev&&prev!==k){rev.delete(e);revAmbiguous.add(e)}else rev.set(e,k)})});
var cache=new Map();
function pick(k){var v=D[k];if(!v)return undefined;var x=v[IDX[lang]];return x==null||x===''?v[0]:x}
function core(t){
  var v=pick(t);if(v!=null&&exact.has(t))return v;
  // Prefer a complete source/translated phrase before attempting fragments.
  if(rev.has(t))return pick(rev.get(t));
  var k=normalized.get(norm(t));if(k)return pick(k);
  var candidates57=templateCandidates57(t);for(var i=0;i<candidates57.length;i++){var T=candidates57[i];if(t.indexOf(T.lit)<0)continue;var m=T.re.exec(t);if(m){var out=pick(T.k);if(out==null)continue;return out.replace(/\{(\d)\}/g,function(_,n){var x=m[+n+1];return x==null?'':tr(x)})}}
  if(fragRe&&t.length>=5){var changed=false,r=t.replace(fragRe,function(s){var o=pick(s);if(o==null)return s;changed=true;return o});if(changed)return r}
  return null;
}
function tr(s){
  if(s==null)return s;s=String(s);
  if(s.length<2||!/[A-Za-zÀ-ÿ]/.test(s))return s;
  var ck=lang+'\u0001'+s,c=cache.get(ck);if(c!==undefined)return c;
  var m=/^(\s*)([\s\S]*?)(\s*)$/.exec(s),t=m[2],r;
  if(lang==='es'){r=exact.has(t)?t:rev.get(t)||t}
  else r=core(t);
  var out=r==null?s:m[1]+r+m[3];
  if(cache.size>40000)cache.clear();cache.set(ck,out);return out;
}
// ---- DOM ----
var src=new WeakMap(),asrc=new WeakMap();
var ATTRS=['title','placeholder','aria-label','data-tip','alt','label'];
var SKIP={SCRIPT:1,STYLE:1,TEXTAREA:1,NOSCRIPT:1,CODE:1};
function skipEl(el,attrs){for(var e=el;e;e=e.parentElement){if((SKIP[e.tagName]&&!(attrs&&e===el&&e.tagName==='TEXTAREA'))||e.isContentEditable||(e.hasAttribute&&e.hasAttribute('data-no-tr')))return true}return false}
function doText(n,trusted){
  var cur=n.nodeValue,rec=src.get(n);
  // Our own observer notifications and already localized nodes need no work.
  if(rec&&cur===rec.shown&&rec.lang===lang)return;
  var p=n.parentElement;if(!p||p.tagName==='TEXTAREA'||(!trusted&&skipEl(p)))return;
  if(!rec||cur!==rec.shown){rec={src:cur};if(p.tagName==='OPTION'&&!p.hasAttribute('value'))p.setAttribute('value',p.textContent)}
  var out=tr(rec.src);rec.shown=out;rec.lang=lang;src.set(n,rec);if(out!==cur)n.nodeValue=out;
}
function doAttrs(el,trusted){
  if(!trusted&&skipEl(el,true))return;
  var map=asrc.get(el);
  for(var i=0;i<ATTRS.length;i++){var a=ATTRS[i];if(!el.hasAttribute(a))continue;var cur=el.getAttribute(a),r=map&&map[a];if(r&&cur===r.shown&&r.lang===lang)continue;if(!map){map={};asrc.set(el,map)}if(!r||cur!==r.shown)r={src:cur};var out=tr(r.src);r.shown=out;r.lang=lang;map[a]=r;if(out!==cur)el.setAttribute(a,out)}
  if(el.tagName==='INPUT'&&/^(button|submit|reset)$/i.test(el.type)&&el.value){var cv=el.value,rv=map&&map.value;if(rv&&cv===rv.shown&&rv.lang===lang)return;if(!map){map={};asrc.set(el,map)}if(!rv||cv!==rv.shown)rv={src:cv};var ov=tr(rv.src);rv.shown=ov;rv.lang=lang;map.value=rv;if(ov!==cv)el.value=ov}
}
function walk(root){
  if(!root)return;
  if(root.nodeType===3){doText(root,false);return}
  if(root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;
  if(root.nodeType===1){if(skipEl(root,true))return;doAttrs(root,true);if(root.tagName==='TEXTAREA')return}
  var tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,{acceptNode:function(n){
     if(n.nodeType===1&&((SKIP[n.tagName]&&n.tagName!=='TEXTAREA')||n.isContentEditable||n.hasAttribute('data-no-tr')))return NodeFilter.FILTER_REJECT;
     return NodeFilter.FILTER_ACCEPT;
  }}),n;
  while(n=tw.nextNode()){if(n.nodeType===3)doText(n,true);else doAttrs(n,true)}
}
var busy=false;
var obs=new MutationObserver(function(list){
  if(busy)return;busy=true;
  try{for(var i=0;i<list.length;i++){var m=list[i];
    if(m.type==='characterData')doText(m.target);
    else if(m.type==='attributes'){if(m.attributeName!=='value'||(m.target.tagName==='INPUT'&&/^(button|submit|reset)$/i.test(m.target.type)))doAttrs(m.target)}
    else for(var j=0;j<m.addedNodes.length;j++)walk(m.addedNodes[j]);}
  }finally{busy=false}
});
function start(){walk(document.documentElement);obs.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS.concat(['value'])});titleFix()}
var docTitle=null;function titleFix(){var t=document.title;if(docTitle&&t===docTitle.shown)t=docTitle.src;docTitle={src:t,shown:tr(t)};if(document.title!==docTitle.shown)document.title=docTitle.shown}
// texto original de un elemento (para el código que compara etiquetas)
window.formiaSrc=function(el){if(!el)return '';var s='',tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),n;while(n=tw.nextNode()){var r=src.get(n);s+=r&&r.shown===n.nodeValue?r.src:n.nodeValue}return s};
// ---- diálogos del navegador ----
['alert','confirm','prompt'].forEach(function(f){var o=window[f];if(!o)return;window[f]=function(msg){var a=[].slice.call(arguments);if(typeof msg==='string')a[0]=tr(msg);return o.apply(window,a)}});
// ---- lienzo (rótulos del plano, tendido, previsualizaciones) ----
try{var C=CanvasRenderingContext2D.prototype;['fillText','strokeText','measureText'].forEach(function(f){var o=C[f];C[f]=function(t){var a=[].slice.call(arguments);if(typeof t==='string')a[0]=tr(t);return o.apply(this,a)}})}catch(e){}

function trIn(s,l){var o=lang;lang=l;try{return tr(s)}finally{lang=o}}
// PDF, DXF y PLT solo admiten letras latinas: en chino, hindi, árabe, bengalí y ruso salen en inglés.
function fileLang(){return LATIN[lang]?lang:'en'}
window.formiaTrPdf=function(s){return trIn(s,fileLang())};
// ---- archivos descargados (SVG, DXF, CSV, PLT) ----
window.formiaTrFile=function(text,type,name){
  if(lang==='es'||typeof text!=='string')return text;
  var t=String(type||'')+' '+String(name||'');
  try{
    if(/svg/i.test(t))return text.replace(/(<(text|tspan|title|desc)\b[^>]*>)([^<]*)(<\/\2>)/g,function(_,a,tag,body,c){return a+tr(body)+c});
    if(/dxf/i.test(t)){var L=text.split(/\r?\n/),fl=fileLang();for(var i=0;i+1<L.length;i+=1){var c=L[i].trim();if((c==='1'||c==='3')&&i%2===0)L[i+1]=trIn(L[i+1],fl)}return L.join(text.indexOf('\r\n')>=0?'\r\n':'\n')}
    if(/csv/i.test(t)){var sep=(text.split('\n')[0].split(';').length>text.split('\n')[0].split(',').length)?';':',';return text.split('\n').map(function(line){return line.split(sep).map(function(cell){var q=/^".*"$/.test(cell),v=q?cell.slice(1,-1).replace(/""/g,'"'):cell;if(!/[A-Za-zÀ-ÿ]{2}/.test(v))return cell;var o=tr(v);return q||o.indexOf(sep)>=0||o.indexOf('"')>=0?'"'+o.replace(/"/g,'""')+'"':o}).join(sep)}).join('\n')}
    if(/hpgl|plt/i.test(t))return text.replace(/LB([^\u0003]*)\u0003/g,function(_,b){return 'LB'+trIn(b,fileLang())+'\u0003'});
  }catch(e){}
  return text;
};
// ---- API ----
window.formiaTr=tr;
window.formiaLangs=LANGS;
window.formiaLang=function(){return lang};
window.formiaSetLang=function(l,opts){
  if(!LANGS.some(function(x){return x[0]===l}))return;
  lang=l;try{localStorage.setItem(KEY,l)}catch(e){}
  setDir();busy=true;try{walk(document.documentElement);titleFix()}finally{busy=false}
  var fr=document.querySelectorAll('iframe');for(var i=0;i<fr.length;i++){try{fr[i].contentWindow.postMessage({formiaLang:l},'*')}catch(e){}}
  var sel=document.querySelectorAll('select[data-formia-lang]');for(var j=0;j<sel.length;j++){sel[j].value=l;sel[j].title=tr('Idioma');sel[j].setAttribute('aria-label',tr('Idioma'));}
  if(!(opts&&opts.silent)){try{window.dispatchEvent(new CustomEvent('formia-lang',{detail:l}))}catch(e){}try{if(window.parent&&window.parent!==window)window.parent.postMessage({formiaLang:l},'*')}catch(e){}}
};
window.addEventListener('message',function(e){if(e.data&&e.data.formiaLang&&e.data.formiaLang!==lang){window.formiaSetLang(e.data.formiaLang,{silent:true});try{window.dispatchEvent(new CustomEvent('formia-lang-remote',{detail:e.data.formiaLang}))}catch(x){}}});
window.formiaLangSelect=function(){var s=document.createElement('select');s.setAttribute('data-formia-lang','');s.setAttribute('data-no-tr','');s.setAttribute('aria-label',tr('Idioma'));s.title=tr('Idioma');
  LANGS.forEach(function(l){var o=document.createElement('option');o.value=l[0];o.textContent=l[1];s.append(o)});s.value=lang;s.onchange=function(){window.formiaSetLang(s.value)};return s};
function setDir(){document.documentElement.lang=lang;document.documentElement.dir=(lang==='ar'&&!window.FORMIA_NO_RTL)?'rtl':'ltr';if(window.FORMIA_NO_RTL&&lang==='ar')document.documentElement.classList.add('formia-ar');else document.documentElement.classList.remove('formia-ar')}
setDir();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
