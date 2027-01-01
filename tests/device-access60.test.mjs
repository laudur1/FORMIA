import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import landing from '../cloudflare/landing.mjs';
import * as policy from '../cloudflare/device-access60.mjs';
const {deviceKind60,clientPhone60,deviceBootstrap60,phoneRequest60,mobileLanding60}=policy;
const phone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const androidPhone='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36';
const ipad='Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1';
const tablet='Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
const desktop='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
const mac='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
assert.equal(deviceKind60(phone),1);assert.equal(deviceKind60(androidPhone,'?0'),1);assert.equal(deviceKind60(ipad,'?1'),2);assert.equal(deviceKind60(tablet,'?1'),2);
assert.equal(deviceKind60('Mozilla/5.0 (Linux; Android 14; K) Chrome/130 Safari/537.36','?0'),0);
assert.equal(deviceKind60(desktop,'?0'),0);assert.equal(deviceKind60(mac),0);assert.equal(deviceKind60('unknown','?1'),1);
const coarse=()=>({matches:true}),fine=()=>({matches:false});
assert(clientPhone60({userAgent:mac,platform:'MacIntel',maxTouchPoints:5},{width:390,height:844},coarse));
assert(clientPhone60({userAgent:mac,platform:'MacIntel',maxTouchPoints:5},{width:844,height:390},coarse));
assert(!clientPhone60({userAgent:mac,platform:'MacIntel',maxTouchPoints:5},{width:768,height:1024},coarse));
assert(!clientPhone60({userAgent:desktop,maxTouchPoints:0},{width:500,height:850},fine));
assert(!clientPhone60({userAgent:tablet,maxTouchPoints:5},{width:540,height:900},coarse));
assert(clientPhone60({userAgent:desktop,maxTouchPoints:5},{width:393,height:852},coarse));
console.log('PASS iOS/Android phones, tablets, iPad desktop mode, touch devices and landscape phones; desktop window size irrelevant');

// Exercise the real worker fetch handler with isolated Asset / Durable
// Object bindings. This also checks the Ads injection stays on landing.
const workerText=fs.readFileSync(new URL('../cloudflare/worker.mjs',import.meta.url),'utf8');
const start=workerText.indexOf('let shellPreferenceCache36='),end=workerText.indexOf('export class LdvState');
const code=workerText.slice(start,end).replace('export default {','const worker={')+';worker';
const calls=[];
const state={fetch:req=>{calls.push(['state',new URL(req.url).pathname,new URL(req.url).searchParams.get('action')]);return new Response('STATE',{status:200})}};
const env={LDV_STATE:{get:()=>state,idFromName:x=>x},ASSETS:{fetch:async req=>{
 const p=new URL(req.url).pathname;calls.push(['asset',p]);
 if(p.endsWith('.mp4'))return new Response('video',{headers:{'content-type':'video/mp4'}});
 return new Response(req.method==='HEAD'?null:'<!doctype html><html><head></head><body><form id="register">ACCOUNT</form></body></html>',{headers:{'content-type':'text/html','etag':'v1','content-length':'100'}});
}}};
class MockRewrite{
 constructor(){this.handlers=[]}
 on(selector,handler){this.handlers.push([selector,handler]);return this}
 async transform(response){let html=await response.text();for(const [selector,handler] of this.handlers)if(selector==='head')handler.element({prepend(s){html=html.replace('<head>','<head>'+s)}});
 return new Response(html,{headers:response.headers,status:response.status})}
}
const ctx=vm.createContext({...policy,landing,URL,Headers,Request,Response,console,HTMLRewriter:MockRewrite,patchLanguagePreference36:s=>s,patchTrialShell:s=>s});
const app=vm.runInContext(code,ctx);
function req(path,ua=phone,extra={}){return new Request('https://form.lvdv.workers.dev'+path,{...extra,headers:{'user-agent':ua,...extra.headers}})}
async function get(path,ua=phone,extra={}){const r=await app.fetch(req(path,ua,extra),env);return{response:r,html:await r.text()}}
for(const path of ['/','/?utm_source=google','/?gclid=test','/index','/index.html','/index/']){
 calls.length=0;const {html,response}=await get(path);assert.equal(response.status,200);assert(html.includes('¿Tienes preguntas?'));assert(html.includes('#tour'));assert(html.includes('formAdsReady'));assert(html.includes('!window.formDevicePhone60'));assert(!html.includes('id="register"'));assert.equal(calls.length,0);
}
for(const path of ['/?registro=1','/?acceso=1','/?open=admin','/?payment=success','/?PayerID=1','/?token=secret','/?recovery_token=x','/?confirmation_token=x','/index.html?registro=1','/index?acceso=1','/trial-confirm','/trial-confirm.html','/trial-confirm/','/admin-install','/admin-install.html','/admin-install.html/','/device-required']){
 calls.length=0;const {html,response}=await get(path);assert.equal(response.status,200);assert(html.includes('Disponible en tablet y computador'),path);assert(!html.includes('id="register"'));assert(!html.includes('formAdsReady'));assert(response.headers.get('cache-control').includes('no-store'));assert.equal(calls.length,0,path);
}
for(const ua of [ipad,tablet,desktop,mac]){
 for(const path of ['/?registro=1','/?acceso=1','/?open=admin','/trial-confirm.html','/admin-install.html']){
  calls.length=0;const {html,response}=await get(path,ua);assert.equal(response.status,200);assert(html.includes('id="register"'),path);assert(html.includes('form-device-access'));assert.equal(calls[0][0],'asset');
 }
}
for(const path of ['/api?action=signup','/.netlify/functions/api?action=login','/api?action=atelier','/api?action=trial_confirm','/api?action=checkout','/api?action=projects']){
 calls.length=0;const {html,response}=await get(path,phone,{method:'POST',body:'{}'});assert.equal(response.status,403);assert.equal(JSON.parse(html).code,'TABLET_OR_COMPUTER_REQUIRED');assert.equal(calls.length,0);
}
for(const path of ['/api?action=verify&token=not-consumed','/.netlify/functions/api?action=verify&token=not-consumed']){calls.length=0;const {html}=await get(path);assert(html.includes('Disponible en tablet y computador'));assert(!html.includes('not-consumed'));assert.equal(calls.length,0)}
for(const [path,method,ua] of [['/submissions','POST',phone],['/api?action=signup','POST',tablet],['/api?action=atelier','GET',ipad],['/api?action=paypal_webhook','POST',phone]]){
 calls.length=0;const {html}=await get(path,ua,{method,...(method==='POST'?{body:'{}'}:{})});assert.equal(html,'STATE');assert.equal(calls[0][0],'state');
}
calls.length=0;assert.equal((await get('/portada/demo.mp4')).html,'video');assert.equal(calls[0][0],'asset');
assert.equal((await get('/?registro=1',phone,{method:'HEAD'})).html,'');
for(const [lang,title] of [['es','Disponible en tablet y computador'],['en','Available on tablets and computers'],['fr','Disponible sur tablette et ordinateur'],['pt','Disponível em tablets e computadores'],['de','Verfügbar auf Tablets und Computern'],['it','Disponibile su tablet e computer']]){
 const {html}=await get('/?registro=1',phone,{headers:{'accept-language':lang}});assert(html.includes('<html lang="'+lang+'">'));assert(html.includes(title),lang);
}
const config=fs.readFileSync(new URL('../wrangler.toml',import.meta.url),'utf8');for(const path of ['/trial-confirm','/trial-confirm.html','/admin-install','/admin-install.html','/index','/device-required'])assert(config.includes('"'+path+'"'),path);
console.log('PASS account routes, login/registration/editor APIs, direct links, confirmation links, all six languages, tablet and desktop access; public site, media, submissions and existing conversion script remain available.');

// Run the actual early-browser code. It must not navigate away from public
// home just because a mobile browser has an existing session.
const body=s=>s.slice(s.indexOf('>')+1,s.lastIndexOf('</script>'));
function client(mode,ua,screen,touch,match,stored=true){
 const loc={href:'https://form.lvdv.workers.dev/',origin:'https://form.lvdv.workers.dev',next:'',assign(v){this.next=v},replace(v){this.next=v}};
 const win={stop(){},matchMedia:()=>({matches:match})};const doc={documentElement:{style:{}},addEventListener(type,fn){this.handler=fn}};
 const c=vm.createContext({navigator:{userAgent:ua,maxTouchPoints:touch,platform:ua===mac?'MacIntel':''},screen,window:win,location:loc,document:doc,URL,URLSearchParams,sessionStorage:{getItem(){return stored?'session':null}}});
 vm.runInContext(body(deviceBootstrap60(mode,false)),c);
 if(mode==='landing'){const h=mobileLanding60(landing),s=h.match(/<script>([\s\S]*?)<\/script>/)[1];vm.runInContext(s,c)}
 return {loc,win,doc}
}
const mobileHome=client('landing',phone,{width:390,height:844},5,true);assert.equal(mobileHome.loc.next,'');assert(mobileHome.win.formDevicePhone60);
let prevented=false;mobileHome.doc.handler({target:{closest(){return {href:'https://form.lvdv.workers.dev/?registro=1'}}},preventDefault(){prevented=true}});assert(prevented&&mobileHome.loc.next==='/device-required');
assert.equal(client('account',mac,{width:390,height:844},5,true).loc.next,'/device-required');
assert.equal(client('account',mac,{width:768,height:1024},5,true).loc.next,'');
assert.equal(client('account',desktop,{width:400,height:1024},0,false).loc.next,'');
console.log('PASS desktop-mode phone client guard, public landing session behavior, CTA restriction and tablets allowed.');
